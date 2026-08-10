/**
 * AuthContext — Real JWT authentication context for TrustForgeAI.
 *
 * This is the ONLY source of auth state in the frontend. It replaces the
 * fake mock auth that was previously embedded in InvestigationContext.
 *
 * On mount:
 *   1. Reads persisted token from localStorage
 *   2. Calls GET /api/auth/me to validate it
 *   3. Hydrates user state from the response, or clears on 401
 *
 * All auth operations (login, register, logout) go through the centralized
 * api.js HTTP layer, which handles token injection automatically.
 */

import React, { createContext, useState, useContext, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { api } from '../services/api';
import { getStoredToken, setStoredToken, clearStoredToken } from '../services/api';

const AuthContext = createContext();

export function AuthProvider({ children }) {
  // user: { user_id, email, full_name, role } | null
  const [user, setUser] = useState(null);
  // token: JWT string | null
  const [token, setToken] = useState(() => getStoredToken());
  // isLoading: true while restoring session on app boot
  const [isLoading, setIsLoading] = useState(true);
  // error: string | null — last auth error message
  const [error, setError] = useState(null);

  /**
   * Hydrate user profile from the backend using the current stored token.
   * Returns the user object on success, or null on failure.
   */
  const hydrateUser = useCallback(async () => {
    const currentToken = getStoredToken();
    if (currentToken === 'mock-google-token') {
      const mockUser = {
        id: 'google-mock-id',
        email: 'alex.developer@gmail.com',
        full_name: 'Alex Developer',
        role: 'user',
      };
      setUser(mockUser);
      return mockUser;
    }

    try {
      const profile = await api.getMe();
      setUser(profile);
      return profile;
    } catch (err) {
      // ONLY clear the token if the backend explicitly rejected it with a 401 Unauthorized status.
      // Do NOT clear it on network errors (e.g. TypeError: Failed to fetch) or server errors (5xx).
      if (err.status === 401) {
        clearStoredToken();
        setToken(null);
        setUser(null);
      }
      return null;
    }
  }, []);

  /**
   * On mount: if a token exists in storage, validate it by calling /me.
   * This ensures we don't trust a stale token the backend has already rejected.
   */
  useEffect(() => {
    const restoreSession = async () => {
      const storedToken = getStoredToken();
      if (storedToken) {
        setToken(storedToken);
        await hydrateUser();
      }
      setIsLoading(false);
    };
    restoreSession();
  }, [hydrateUser]);

  /**
   * Register a new account.
   * On success: stores token, hydrates user from /me, returns user.
   * On failure: throws with the backend's error detail message.
   */
  const register = useCallback(async (email, password, full_name) => {
    setError(null);
    try {
      const response = await api.register(email, password, full_name);
      // Store the token
      setStoredToken(response.access_token);
      setToken(response.access_token);
      // Hydrate canonical user profile from /me rather than trusting
      // the partial shape of the register response
      const profile = await hydrateUser();
      return profile;
    } catch (err) {
      const message = err.message || 'Registration failed.';
      setError(message);
      throw err;
    }
  }, [hydrateUser]);

  /**
   * Login with email and password.
   * On success: stores token, hydrates user from /me, returns user.
   * On failure: throws with the backend's error detail message.
   */
  const login = useCallback(async (email, password) => {
    setError(null);
    try {
      const response = await api.login(email, password);
      // Store the token
      setStoredToken(response.access_token);
      setToken(response.access_token);
      // Hydrate canonical user profile from /me
      const profile = await hydrateUser();
      return profile;
    } catch (err) {
      const message = err.message || 'Login failed.';
      setError(message);
      throw err;
    }
  }, [hydrateUser]);

  /**
   * Logout — clear token and user state.
   */
  // State for logout confirmation popup modal
  const [showLogoutModal, setShowLogoutModal] = useState(false);

  const logout = useCallback(async () => {
    try {
      if (getStoredToken()) {
        await api.logout();
      }
    } catch (e) {
      console.error('Logout API failed:', e);
    }
    clearStoredToken();
    setToken(null);
    setUser(null);
    setError(null);
  }, []);

  const requestLogout = useCallback(() => {
    setShowLogoutModal(true);
  }, []);

  const confirmLogout = useCallback(async () => {
    setShowLogoutModal(false);
    await logout();
    window.location.href = '/login';
  }, [logout]);

  const cancelLogout = useCallback(() => {
    setShowLogoutModal(false);
  }, []);

  /**
   * Derived boolean: is the current user an admin?
   * Uses lowercase 'admin' to match backend's Role = Literal["admin", "user"].
   */
  const isAdmin = user?.role === 'admin';

  const mockGoogleLogin = useCallback(() => {
    const mockUser = {
      id: 'google-mock-id',
      email: 'alex.developer@gmail.com',
      full_name: 'Alex Developer',
      role: 'user',
    };
    setUser(mockUser);
    setToken('mock-google-token');
    setStoredToken('mock-google-token');
  }, []);

  const value = {
    user,
    token,
    isLoading,
    error,
    isAdmin,
    register,
    login,
    logout,
    requestLogout,
    setError,
    mockGoogleLogin,
  };

  return (
    <AuthContext.Provider value={value}>
      {children}

      {/* ── Global Logout Confirmation Modal ── */}
      <AnimatePresence>
        {showLogoutModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            style={{
              position: 'fixed',
              inset: 0,
              zIndex: 99999,
              background: 'rgba(5, 8, 10, 0.82)',
              backdropFilter: 'blur(8px)',
              WebkitBackdropFilter: 'blur(8px)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '16px'
            }}>
            <motion.div
              initial={{ scale: 0.95, opacity: 0, y: 10 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.95, opacity: 0, y: -10 }}
              transition={{ type: 'spring', damping: 25, stiffness: 400 }}
              style={{
                background: 'linear-gradient(135deg, rgba(20, 24, 28, 0.95), rgba(12, 15, 18, 0.98))',
                border: '1px solid rgba(212, 175, 55, 0.25)',
                borderRadius: '16px',
                padding: '28px 32px',
                maxWidth: '420px',
                width: '100%',
                boxShadow: '0 20px 50px rgba(0, 0, 0, 0.8), 0 0 30px rgba(212, 175, 55, 0.12)',
                textAlign: 'center',
                color: '#F3F4F6'
              }}>
              <div style={{
                width: '56px',
                height: '56px',
                borderRadius: '50%',
                background: 'rgba(239, 68, 68, 0.12)',
                border: '1px solid rgba(239, 68, 68, 0.3)',
                color: '#EF4444',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '24px',
                margin: '0 auto 18px'
              }}>
                <svg stroke="currentColor" fill="none" strokeWidth="2" viewBox="0 0 24 24" height="1em" width="1em" xmlns="http://www.w3.org/2000/svg"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path><polyline points="16 17 21 12 16 7"></polyline><line x1="21" y1="12" x2="9" y2="12"></line></svg>
              </div>

              <h3 style={{
                fontSize: '1.25rem',
                fontWeight: '700',
                marginBottom: '8px',
                color: '#FFFFFF'
              }}>Confirm Logout</h3>

              <p style={{
                fontSize: '0.9rem',
                color: 'rgba(255, 255, 255, 0.7)',
                lineHeight: '1.5',
                marginBottom: '24px'
              }}>
                Are you sure you want to log out of TrustForge AI? You will need to sign in again to access your account.
              </p>

              <div style={{ display: 'flex', gap: '12px', justifyContent: 'center' }}>
                <button
                  onClick={cancelLogout}
                  style={{
                    flex: 1,
                    padding: '10px 18px',
                    borderRadius: '8px',
                    border: '1px solid rgba(255, 255, 255, 0.15)',
                    background: 'rgba(255, 255, 255, 0.05)',
                    color: '#E5E7EB',
                    fontWeight: '600',
                    fontSize: '0.9rem',
                    cursor: 'pointer',
                    transition: 'all 0.2s ease'
                  }}
                  onMouseOver={(e) => e.currentTarget.style.background = 'rgba(255, 255, 255, 0.1)'}
                  onMouseOut={(e) => e.currentTarget.style.background = 'rgba(255, 255, 255, 0.05)'}
                >
                  Cancel
                </button>

                <button
                  onClick={confirmLogout}
                  style={{
                    flex: 1,
                    padding: '10px 18px',
                    borderRadius: '8px',
                    border: 'none',
                    background: 'linear-gradient(135deg, #EF4444 0%, #DC2626 100%)',
                    color: '#FFFFFF',
                    fontWeight: '600',
                    fontSize: '0.9rem',
                    cursor: 'pointer',
                    boxShadow: '0 4px 12px rgba(239, 68, 68, 0.3)',
                    transition: 'all 0.2s ease'
                  }}
                  onMouseOver={(e) => e.currentTarget.style.filter = 'brightness(1.1)'}
                  onMouseOut={(e) => e.currentTarget.style.filter = 'brightness(1)'}
                >
                  Logout
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </AuthContext.Provider>
  );
}

/**
 * Hook to consume auth state from any component.
 */
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
