import React, { createContext, useState, useContext, useEffect } from 'react';
import { api } from '../services/api';
import { useAuth } from './AuthContext';

const InvestigationContext = createContext();

// Mock Initial Data representing the 6 different modules
const initialInvestigations = [
  {
    id: 'TF-9082',
    fileName: 'WhatsApp_Chat_Screenshot.png',
    fileType: 'image',
    fileSize: '4.2 MB',
    date: '2026-07-03',
    status: 'Dangerous',
    riskScore: 92,
    module: 'Banking',
    verdict: 'Malicious Phishing Attempt',
    summary: 'Phishing URLs detected inside the chat screenshot aiming to divert bank tokens.',
    results: {
      riskScore: 92,
      detectedUrls: ['https://secure-trustforge-login-auth.com', 'https://verif-bank-telemetry.xyz'],
      intent: 'Urgent Wire Action / Credential Harvesting',
      evidence: 'OCR detected visual template matching Bank of America phishing layouts.',
      trustScore: 8,
      recommendations: 'Blacklist the IP address domain and flag incoming SMS tokens immediately.'
    },
    classification: {
      input_type: 'image',
      image_authenticity: 'Fake',
      image_by: 'AI',
      intention: 'Credential Harvesting',
      trust_score: 8,
      risk_score: 92
    },
    timeline: [
      { time: '12:00 PM', event: 'File uploaded: WhatsApp_Chat_Screenshot.png' },
      { time: '12:01 PM', event: 'OCR Text extraction completed' },
      { time: '12:02 PM', event: 'Intent analyzer flagged coercive finance jargon' },
      { time: '12:03 PM', event: 'Trust engine calculated high risk verdict' }
    ]
  },
  {
    id: 'TF-8971',
    fileName: 'Urgent_Voice_Memo.mp3',
    fileType: 'audio',
    fileSize: '12.8 MB',
    date: '2026-07-02',
    status: 'Dangerous',
    riskScore: 95,
    module: 'Voice Clone',
    verdict: 'Voice Synthesized Grandparent Scam',
    summary: 'Voice clone asking for rapid emergency bank transfer. Elevated risk due to synthesized voice profile.',
    results: {
      cloneProbability: 98,
      speakerMatch: 12,
      confidenceScore: 95,
      evidence: 'Acoustic leakage detected at 440Hz spectrum. Formant patterns match AI synthetic generation.',
      trustScore: 5,
      recommendations: 'Perform out-of-band verification via security question. Do not transfer funds.'
    },
    classification: {
      voice_by: 'AI',
      voice_authenticity: 'Fake',
      intention: 'Emergency impersonation scam',
      trust_score: 5,
      risk_score: 95
    },
    timeline: [
      { time: '10:15 AM', event: 'Audio recording uploaded: Urgent_Voice_Memo.mp3' },
      { time: '10:16 AM', event: 'Acoustic feature analysis initiated' },
      { time: '10:17 AM', event: 'Voice Clone model flagged artificial frequency modulations' },
      { time: '10:18 AM', event: 'Trust Engine marked clone probability at 98%' }
    ]
  },
  {
    id: 'TF-7652',
    fileName: 'CEO_Statement.mp4',
    fileType: 'video',
    fileSize: '45.1 MB',
    date: '2026-06-28',
    status: 'Suspicious',
    riskScore: 68,
    module: 'Deepfake',
    verdict: 'Deepfaked Executive Statement',
    summary: 'Lip sync inconsistency detected on high frame rate video statement.',
    results: {
      fakeProbability: 76,
      heatmap: [45, 62, 78, 81, 76, 54, 40], // frame anomalies
      confidence: 84,
      evidence: 'Visual artifacts near jawline boundary. Temporal inconsistency in eye blinks.',
      trustScore: 32,
      recommendations: 'Cross-reference audio tracks. Request raw camera telemetry or cryptographic watermark.'
    },
    classification: {
      video_by: 'AI',
      video_authenticity: 'Fake',
      frames_analyzed: 120,
      intention: 'Disinformation / Corporate Sabotage',
      trust_score: 32,
      risk_score: 68
    },
    timeline: [
      { time: '04:10 PM', event: 'Video file uploaded: CEO_Statement.mp4' },
      { time: '04:11 PM', event: 'Frame extraction & face cropping completed' },
      { time: '04:12 PM', event: 'Temporal neural net highlighted facial boundary noise' }
    ]
  },
  {
    id: 'TF-5512',
    fileName: 'Dating_App_Conversation.txt',
    fileType: 'text',
    fileSize: '0.4 MB',
    date: '2026-06-25',
    status: 'Safe',
    riskScore: 15,
    module: 'Romance',
    verdict: 'Low Risk Communication Profile',
    summary: 'Conversation checks out. No signs of emotional coercion, financial solicitation, or romance scam templates.',
    results: {
      romanceScamScore: 12,
      emotionTimeline: ['Neutral', 'Friendly', 'Friendly', 'Slightly Concerned'],
      behaviorPattern: 'Consistent responses with zero rapid transition triggers or money prompts.',
      evidence: 'No wire transfer requests, cryptocurrency mentions, or urgent medical emergency triggers.',
      trustScore: 88,
      recommendations: 'Standard communication flags apply. No security actions required.'
    },
    classification: {
      profile_by: 'Human',
      authenticity: 'Real',
      intention: 'Genuine interaction',
      trust_score: 88,
      risk_score: 12
    },
    timeline: [
      { time: '09:00 AM', event: 'Chat text log uploaded' },
      { time: '09:01 AM', event: 'Sentiment parsing and emotion graphing completed' },
      { time: '09:02 AM', event: 'Trust assessment completed: Safe' }
    ]
  },
  {
    id: 'TF-4122',
    fileName: 'Crypto_Assistant_Job.pdf',
    fileType: 'document',
    fileSize: '1.2 MB',
    date: '2026-06-20',
    status: 'Dangerous',
    riskScore: 89,
    module: 'Recruitment',
    verdict: 'Fake Recruitment Advertisement',
    summary: 'Unsolicited telegram recruitment offer. Requiring collateral payment prior to work assignment.',
    results: {
      companyTrustScore: 5,
      fakeRecruiterProbability: 92,
      evidence: 'Company registration number does not exist. Layout uses high-pressure commission tactics.',
      riskScore: 89,
      recommendations: 'Cease communication immediately. Report telegram username to safety registers.'
    },
    classification: {
      content_by: 'AI',
      authenticity: 'Fake',
      intention: 'Advance-fee fraud',
      trust_score: 5,
      risk_score: 89
    },
    timeline: [
      { time: '11:10 AM', event: 'Offer letter PDF uploaded' },
      { time: '11:11 AM', event: 'Extracted text & mapped company details' },
      { time: '11:12 AM', event: 'Verified registration registry. Result: Fraudulent entity' }
    ]
  },
  {
    id: 'TF-3091',
    fileName: 'trustforge_bypass.apk',
    fileType: 'apk',
    fileSize: '8.7 MB',
    date: '2026-06-15',
    status: 'Dangerous',
    riskScore: 98,
    module: 'APK',
    verdict: 'Malware Infected Android APK',
    summary: 'APK requests dangerous overlay permissions and attempts command & control connections.',
    results: {
      malwareScore: 98,
      permissionRisk: 'Critical (Overlay, SMS Reading, Boot Execution)',
      threatCategory: 'Banker Trojan / Spyware',
      behaviorSummary: 'Attempts network connection to offshore IP address. Dynamically binds overlays on banking apps.',
      trustScore: 2,
      recommendations: 'Uninstall from all testing sandboxes. Block the target C2 domain names.'
    },
    classification: {
      file_status: 'Malware',
      intention: 'Data theft / Banking Trojan',
      trust_score: 2,
      risk_score: 98
    },
    timeline: [
      { time: '02:00 PM', event: 'APK package uploaded' },
      { time: '02:01 PM', event: 'Permissions structure extracted: 14 critical triggers' },
      { time: '02:02 PM', event: 'Static code analysis flagged reflection bypass routines' },
      { time: '02:03 PM', event: 'Threat telemetry matched known banker signature databases' }
    ]
  }
];

export const InvestigationProvider = ({ children }) => {
  const [investigations, setInvestigations] = useState([]);

  const { user } = useAuth();

  useEffect(() => {
    if (!user) {
      setInvestigations([]);
      return;
    }
    // Fetch live scan history from backend API (single source of truth)
    api.getScanHistory()
      .then((reports) => {
        if (Array.isArray(reports)) {
          const formatted = reports.map(r => ({
            id: r.report_id,
            fileName: r.details?.image_filename || `${r.input_type}_scan`,
            fileType: r.input_type === 'apk' ? 'apk' : r.input_type === 'voice' || r.input_type === 'video' ? 'file' : 'text',
            fileSize: '1.2 MB',
            date: r.analyzed_at ? r.analyzed_at.split('T')[0] : new Date().toISOString().split('T')[0],
            status: r.verdict === 'DANGEROUS' ? 'Dangerous' : r.verdict === 'SUSPICIOUS' ? 'Suspicious' : 'Safe',
            riskScore: r.risk_score != null ? r.risk_score : 2.0,
            module: r.input_type === 'voice' ? 'Voice Clone' : r.input_type === 'video' ? 'Deepfake' : r.input_type === 'banking' ? 'Banking Scam' : r.input_type === 'romance' ? 'Romance Scam' : r.input_type === 'recruitment' ? 'Recruitment Scam' : 'APK',
            verdict: r.final_decision || r.verdict,
            summary: r.recommendation,
            intention: r.intention || r.classification?.intention || 'None detected',
            classification: r.classification || {},
            results: {
              trustScore: r.trust_score,
              riskScore: r.risk_score,
              confidenceScore: (r.confidence || 0.95) * 100,
              recommendations: r.recommendation,
              evidence: Array.isArray(r.evidence) ? r.evidence.join('; ') : r.evidence
            },
            timeline: r.pipeline_timeline || []
          }));
          setInvestigations(formatted);
        } else {
          setInvestigations([]);
        }
      })
      .catch(() => {
        setInvestigations([]);
      });
  }, [user]);

  const [currentInvestigation, setCurrentInvestigation] = useState(null);
  const [processingState, setProcessingState] = useState({
    status: 'idle', // 'idle' | 'uploading' | 'processing' | 'completed' | 'error'
    progress: 0,
    activeStep: '',
    module: '',
    error: null,
    errorStatus: null,
    validationError: null, // { field, message } from structured backend 422/400
    modelsStatus: {
      fakeRecruiter: 'pending',
      voiceClone: 'pending',
      deepfake: 'pending',
      bankingScam: 'pending',
      imageAnalysis: 'pending'
    }
  });

  const [toasts, setToasts] = useState([]);
  const [notifications, setNotifications] = useState([]);

  const addToast = (message, type = 'info') => {
    const id = Date.now();
    setToasts((prev) => [...prev, { id, message, type }]);
    setTimeout(() => {
      removeToast(id);
    }, 4000);
  };

  const removeToast = (id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  const addNotification = (text) => {
    setNotifications((prev) => [
      { id: Date.now(), text, time: 'Just now', read: false },
      ...prev
    ]);
  };

  const abortControllerRef = React.useRef(null);
  const progressIntervalRef = React.useRef(null);

  const cancelScan = () => {
    if (progressIntervalRef.current) {
      clearInterval(progressIntervalRef.current);
      progressIntervalRef.current = null;
    }
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setProcessingState({
      status: 'idle',
      progress: 0,
      activeStep: '',
      module: '',
      error: null,
      errorStatus: null,
      validationError: null,
      modelsStatus: {
        fakeRecruiter: 'pending',
        voiceClone: 'pending',
        deepfake: 'pending',
        bankingScam: 'pending',
        imageAnalysis: 'pending'
      }
    });
    window.dispatchEvent(new Event('scanCancelled'));
    addToast('Scan process cancelled.', 'info');
  };

  // Start scan pipeline for a specific module calling the real FastAPI backend
  const startModuleScan = (moduleName, payload, options = {}) => {
    if (progressIntervalRef.current) {
      clearInterval(progressIntervalRef.current);
    }
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    const controller = new AbortController();
    abortControllerRef.current = controller;

    const { subType } = options;
    const activeModelKey = 
      moduleName === 'Voice Clone' ? 'voiceClone' :
      moduleName === 'Deepfake' ? 'deepfake' :
      moduleName === 'Banking Scam' ? 'bankingScam' :
      moduleName === 'Recruitment Scam' ? 'fakeRecruiter' :
      'imageAnalysis'; // romance or apk

    setProcessingState({
      status: 'processing',
      progress: 0,
      activeStep: 'Input Validation',
      module: moduleName,
      modelsStatus: {
        fakeRecruiter: activeModelKey === 'fakeRecruiter' ? 'running' : 'pending',
        voiceClone: activeModelKey === 'voiceClone' ? 'running' : 'pending',
        deepfake: activeModelKey === 'deepfake' ? 'running' : 'pending',
        bankingScam: activeModelKey === 'bankingScam' ? 'running' : 'pending',
        imageAnalysis: activeModelKey === 'imageAnalysis' ? 'running' : 'pending'
      }
    });

    // Auto-detect banking sub-type from payload when not explicitly provided
    let effectiveSubType = subType;
    if (moduleName === 'Banking Scam' && !effectiveSubType) {
      if (payload.type === 'url') effectiveSubType = 'url';
      else if (payload.type === 'file' && payload.name && /\.(png|jpg|jpeg)$/i.test(payload.name)) effectiveSubType = 'image';
      else if (payload.type === 'file') effectiveSubType = 'chat';
      else effectiveSubType = 'sms';
    }

    const effectiveModuleName = (effectiveSubType && moduleName === 'Banking Scam')
      ? `${moduleName}-${effectiveSubType}`  // e.g. "Banking Scam-url" -> backend detects "url" in mod_key
      : moduleName;

    const isFilePayload = payload.type === 'file';
    const isRomanceCombinedPayload = payload.type === 'romance_combined';

    // Smooth progress simulation leading up to 90%
    let currentProgress = 0;
    progressIntervalRef.current = setInterval(() => {
      if (currentProgress < 90) {
        currentProgress += 5;
        let step = 'Input Validation';
        if (currentProgress > 75) step = 'Risk Assessment';
        else if (currentProgress > 60) step = 'Trust Engine Fusion';
        else if (currentProgress > 40) step = 'AI Model Inference';
        else if (currentProgress > 20) step = 'Upload Processing';
        
        setProcessingState(prev => ({
          ...prev,
          progress: currentProgress,
          activeStep: step
        }));
      }
    }, 200);

    const runApiCall = async () => {
      try {
        let apiResult;
        const reqOptions = { signal: controller.signal };
        if (isRomanceCombinedPayload) {
          const romanceReport = await api.analyzeRomanceCombined(payload.chatText, payload.imageFile, reqOptions);
          const verdict = romanceReport.classification === 'FAKE' ? 'DANGEROUS'
            : romanceReport.classification === 'UNKNOWN' ? 'SUSPICIOUS' : 'SAFE';
          apiResult = {
            report_id: romanceReport.scan_id,
            verdict,
            final_decision: romanceReport.classification,
            trust_score: romanceReport.trust_score,
            risk_score: romanceReport.risk_score,
            confidence: (romanceReport.source_confidence_calibrated ?? 0.5),
            evidence: romanceReport.evidence || [],
            recommendation: romanceReport.recommendation,
            intention: (romanceReport.intentions || []).join(', ') || 'Not determined',
            classification: {
              input_type: (payload.chatText && payload.imageFile) ? 'chat_and_profile_image'
                : payload.imageFile ? 'profile_image' : 'chat_log',
              profile_by: romanceReport.source === 'ai' ? 'AI' : romanceReport.source === 'human' ? 'Human' : 'Unknown',
              authenticity: romanceReport.classification,
              source_band: romanceReport.source_band,
              four_class_label: romanceReport.four_class_label,
              intention: (romanceReport.intentions || []).join(', ') || 'Not determined',
              recommendation: romanceReport.recommendation,
              trust_score: romanceReport.trust_score,
              risk_score: romanceReport.risk_score,
              chat_result: romanceReport.chat_result || null,
              image_result: romanceReport.image_result || null,
            },
            pipeline_timeline: [
              { time: new Date().toLocaleTimeString(), event: 'Romance combined scan submitted' },
              { time: new Date().toLocaleTimeString(), event: 'Chat + image analyzed independently, then fused' },
              { time: new Date().toLocaleTimeString(), event: `Verdict: ${romanceReport.classification}` },
            ],
          };
        } else if (isFilePayload) {
          apiResult = await api.analyzeFile(payload.data, moduleName, reqOptions);
        } else {
          apiResult = await api.analyzeText(payload.data, effectiveModuleName, payload.additionalParams || {}, reqOptions);
        }
        
        if (progressIntervalRef.current) {
          clearInterval(progressIntervalRef.current);
          progressIntervalRef.current = null;
        }
        
        setProcessingState(prev => ({
          ...prev,
          progress: 100,
          status: 'completed',
          activeStep: 'Completed',
          modelsStatus: {
            ...prev.modelsStatus,
            [activeModelKey]: 'completed'
          }
        }));

        const isScam = apiResult.verdict === 'DANGEROUS' || apiResult.verdict === 'SUSPICIOUS';

        // BUGFIX: previously `module` was stored as the exact string passed
        // to startModuleScan ('Romance Scam', 'Recruitment Scam', 'Banking
        // Scam'), but ResultCard.jsx's per-module breakdown switches on
        // 'Romance' / 'Recruitment' / 'Banking' -- so 3 of 6 modules never
        // matched anything and silently rendered an empty breakdown card.
        // Normalize to a canonical short name here, once, so every
        // consumer (ResultCard, history, dashboards) agrees.
        const moduleCanonical =
          moduleName === 'Romance Scam' ? 'Romance' :
          moduleName === 'Recruitment Scam' ? 'Recruitment' :
          moduleName === 'Banking Scam' ? 'Banking' :
          moduleName; // 'Voice Clone', 'Deepfake', 'APK' already match

        // classification carries the exact domain-specific labels the
        // backend model computed (e.g. voice_by/voice_authenticity,
        // source/authenticity, sms_authenticity, profile_by, file_status,
        // content_by) plus intention/recommendation/trust_score/risk_score.
        // Previously this was entirely dropped -- the frontend only ever
        // read the generic risk_score/trust_score/confidence, which is why
        // reports looked the same regardless of what the model actually
        // found.
        const classification = apiResult.classification || {};
        const intention = apiResult.intention || classification.intention || 'Not determined';
        // Prefer the module's own domain-specific trust/risk scores (e.g. from
        // the voice 4-class model or banking scam detector) over the generic
        // Trust Engine fusion scores, since the module's scores are computed
        // from the actual domain model and directly reflect the analysis.
        const trustScore = classification.trust_score ?? apiResult.trust_score;
        const riskScore = classification.risk_score ?? apiResult.risk_score;

        const formattedResults = {
          riskScore,
          trustScore,
          confidenceScore: apiResult.confidence * 100,
          evidence: apiResult.evidence.join('; '),
          recommendations: apiResult.recommendation,
          intention,
          classification,
          // Per-module fields ResultCard reads, all now sourced from the
          // real classification dict instead of duplicating riskScore.
          cloneProbability: riskScore,
          speakerMatch: trustScore,
          confidence: apiResult.confidence * 100,
          voiceBy: classification.voice_by,
          voiceAuthenticity: classification.voice_authenticity,
          fakeProbability: riskScore,
          videoBy: classification.video_by,
          videoAuthenticity: classification.video_authenticity,
          romanceScamScore: riskScore,
          profileBy: classification.profile_by,
          romanceAuthenticity: classification.authenticity,
          // Individual per-input results (chat text vs profile image),
          // straight from the backend's independently-computed sub-reports.
          chatResult: classification.chat_result,
          imageResult: classification.image_result,
          companyTrustScore: trustScore,
          fakeRecruiterProbability: riskScore,
          contentBy: classification.content_by,
          recruitmentAuthenticity: classification.authenticity,
          malwareScore: riskScore,
          fileStatus: classification.file_status,
          bankingInputType: classification.input_type,
          bankingAuthenticity: classification.sms_authenticity || classification.url_authenticity || classification.image_authenticity,
          bankingBy: classification.image_by || classification.url_by,
          detectedUrls: apiResult.evidence.filter(e => e.includes('http') || e.includes('.com') || e.includes('.xyz') || e.includes('.tk')),
          requestedInputKind: payload.additionalParams?.input_kind || payload.inputKind
        };

        const resultScan = {
          id: apiResult.report_id,
          fileName: payload.name || (isFilePayload ? payload.file.name : 'Text Input'),
          fileType: isFilePayload ? 'file' : 'text',
          fileSize: payload.size ? `${(payload.size / (1024 * 1024)).toFixed(1)} MB` : '1.5 KB',
          date: new Date().toISOString().split('T')[0],
          status: apiResult.verdict === 'DANGEROUS' ? 'Dangerous' : apiResult.verdict === 'SUSPICIOUS' ? 'Suspicious' : 'Safe',
          riskScore,
          module: moduleCanonical,
          verdict: apiResult.final_decision,
          summary: apiResult.recommendation,
          intention,
          classification,
          results: formattedResults,
          timeline: apiResult.pipeline_timeline.map(t => ({
            time: t.time,
            event: t.event
          }))
        };

        setCurrentInvestigation(resultScan);
        setInvestigations(prev => [resultScan, ...prev]);
        addNotification(`Scanned ${resultScan.fileName} via ${moduleName}. Status: ${resultScan.status}`);
        addToast(`Scan ${resultScan.id} completed.`, 'success');
      } catch (err) {
        if (progressIntervalRef.current) {
          clearInterval(progressIntervalRef.current);
          progressIntervalRef.current = null;
        }

        if (err.name === 'AbortError' || err.message?.includes('aborted')) {
          // Scan was cancelled by user, state already handled by cancelScan()
          return;
        }
        console.error(err);

        // Detect structured validation errors (400 / 422) from the backend.
        // api.js already extracts the short `message` from structured detail objects,
        // so err.message is user-friendly (e.g. "Please enter a bank-related SMS only.").
        let validationError = null;
        const status = err.status || err.response?.status;
        if (status === 400 || status === 422) {
          const detail = err.detail || err.response?.data?.detail || err.data?.detail;
          if (detail && typeof detail === 'object' && detail.error === true) {
            validationError = { field: detail.field || 'input', message: detail.message || 'Validation failed.' };
          } else if (typeof detail === 'string' && detail) {
            validationError = { field: 'input', message: detail };
          } else {
            // Fallback: err.message is already the short message from api.js
            validationError = { field: 'input', message: err.message || 'Invalid input provided.' };
          }
        }

        // Always show a concise, user-friendly message — never raw JSON or stack traces.
        const displayMessage = validationError
          ? validationError.message
          : err.message || 'Something went wrong. Please try again.';

        addToast(displayMessage, validationError ? 'warning' : 'error');
        setProcessingState(prev => ({
          ...prev,
          status: 'error',
          error: displayMessage,
          errorStatus: status || null,
          validationError,
          progress: 0
        }));
      }
    };

    runApiCall();
  };

  const startInvestigation = (file) => {
    const ext = '.' + file.name.split('.').pop().toLowerCase();
    let moduleName = 'Recruitment Scam'; // Default fallback
    if (ext === '.apk') {
      moduleName = 'APK';
    } else if (['.mp3', '.wav', '.ogg', '.flac', '.m4a'].includes(ext)) {
      moduleName = 'Voice Clone';
    } else if (['.mp4', '.mov', '.avi', '.mkv'].includes(ext)) {
      moduleName = 'Deepfake';
    } else if (['.png', '.jpg', '.jpeg', '.webp'].includes(ext)) {
      moduleName = 'Recruitment Scam';
    }
    
    startModuleScan(moduleName, {
      type: 'file',
      data: file,
      name: file.name,
      size: file.size
    });
  };

  return (
    <InvestigationContext.Provider
      value={{
        investigations,
        currentInvestigation,
        processingState,
        toasts,
        notifications,
        addToast,
        removeToast,
        addNotification,
        startModuleScan,
        cancelScan,
        startInvestigation,
        setInvestigations,
        setCurrentInvestigation,
        setProcessingState,
      }}
    >
      {children}
    </InvestigationContext.Provider>
  );
};

export const useInvestigation = () => useContext(InvestigationContext);
