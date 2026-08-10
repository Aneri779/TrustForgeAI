from typing import List

def get_recommendation(verdict: str, risk_score: float, evidence: List[str], modality: str) -> str:
    """
    Generate dynamic, actionable recommendations based on detected risk signals.

    Three tiers, not two: SAFE (benign template) / SUSPICIOUS (hedged,
    "possible" language - since this bucket includes cases where the
    underlying model did NOT flag a threat, just wasn't fully confident
    it's clean) / DANGEROUS (assertive, "detected" language - reserved for
    genuinely high-confidence threat findings). Previously SUSPICIOUS and
    DANGEROUS shared the same assertive wording, which produced results
    like "no manipulation artifacts detected" alongside "deepfake video
    detected" for the same report.
    """
    if verdict == "SAFE":
        # BUGFIX: previously every module (voice, banking, romance,
        # recruitment, apk, video) returned this exact same sentence on a
        # SAFE verdict, regardless of what was actually scanned -- so
        # reports across completely different modules and inputs looked
        # identical. Now the SAFE-path text is module-specific, and still
        # calls out any low-severity evidence that was present but didn't
        # cross the SUSPICIOUS threshold, instead of implying the scan
        # found literally nothing to say.
        safe_templates = {
            "banking": "No phishing links, credential-harvesting patterns, or blacklisted domains detected in this payment/transaction content.",
            "voice": "No AI-generation or voice-clone artifacts detected in this audio; acoustic profile is consistent with genuine speech.",
            "video": "No deepfake or manipulation artifacts detected across the analyzed frames.",
            "romance": "No coercion language, urgency-based money requests, or known romance-scam profile patterns detected.",
            "recruitment": "No fraudulent-recruiter indicators (upfront fees, unverifiable company details, high-pressure tactics) detected in this listing/offer.",
            "apk": "No malware-associated permissions or API-call patterns detected in this package.",
        }
        base = safe_templates.get(modality, "No high-severity threats detected in this content.")
        parts = [base, "Proceed with standard security guidelines."]
        if evidence and evidence != ["No major threat indicators found."]:
            parts.append(f"Minor low-severity note(s) on record: {'; '.join(evidence[:3])}.")
        return " ".join(parts)

    hedged = (verdict == "SUSPICIOUS")

    has_high_urgency = any("urgency" in e.lower() or "pressure" in e.lower() for e in evidence)
    has_credentials = any("credentials" in e.lower() or "otp" in e.lower() or "sensitive-info" in e.lower() or "ssn" in e.lower() for e in evidence)
    has_tampering = any("tampering" in e.lower() or "inconsistency" in e.lower() or "synthetic" in e.lower() for e in evidence)

    rec_parts = []

    if modality == "banking":
        rec_parts.append("Some risk indicators were present; treat with caution." if hedged else "DO NOT click any embedded links or transfer funds.")
        if has_credentials:
            rec_parts.append("If you have shared credentials or OTP, contact your bank IMMEDIATELY to freeze your accounts.")
        if has_high_urgency:
            rec_parts.append("Be wary of urgency claims; legitimate banks do not force rapid financial actions via text.")

    elif modality == "voice":
        if hedged:
            rec_parts.append("Some acoustic irregularities were present but not conclusive for voice cloning.")
            rec_parts.append("As a precaution, verify unusual requests out-of-band before acting on them.")
        else:
            rec_parts.append("AI-cloned voice detected. Suspend the call or communication channel immediately.")
            rec_parts.append("Initiate out-of-band verification by calling the contact back on their known, verified number.")
            rec_parts.append("Ask a shared personal security question before proceeding with any action.")

    elif modality == "video":
        if hedged:
            rec_parts.append("Some visual irregularities were present but not conclusive for deepfake manipulation.")
            rec_parts.append("Corroborate the video's claims using another trusted source before acting on it.")
        else:
            rec_parts.append("Synthetic deepfake video detected.")
            if has_tampering:
                rec_parts.append("Analyze structural/boundary inconsistencies or request cryptographic hardware signature metadata.")
            rec_parts.append("Confirm the speaker's claims using alternative press releases or official channels.")

    elif modality == "romance":
        if hedged:
            rec_parts.append("Some profile characteristics loosely match common romance-scam patterns, though not conclusively.")
            rec_parts.append("Stay cautious: avoid sending money and consider a reverse image search on profile photos.")
        else:
            rec_parts.append("Elevated romance scam matching profile patterns.")
            rec_parts.append("Perform a reverse image search on any profile photos.")
            rec_parts.append("Do not send money, gift cards, cryptocurrency, or share intimate media assets.")

    elif modality == "recruitment":
        rec_parts.append("Some listing characteristics are atypical for legitimate postings; verify before proceeding." if hedged else "Fake/scam recruitment offer detected.")
        if not hedged:
            rec_parts.append("Never pay upfront refundable deposits or training fees.")
        rec_parts.append("Verify corporate registry status and contact the company HR directly via their official company domain.")

    elif modality == "apk":
        rec_parts.append("Some permission/behavior signatures are atypical; review before installing." if hedged else "Malicious overlay or access permission signatures flagged.")
        if not hedged:
            rec_parts.append("Do not install this APK package. Delete and quarantine the file immediately.")
        rec_parts.append("Perform a security scan of the device if the APK has already been executed.")

    else:
        rec_parts.append("Some risk signals present; exercise caution." if hedged else "Scam/threat pattern matches verified. Exercise extreme caution.")

    if not rec_parts:
        rec_parts.append("Review detailed scan evidence logs and execute perimeter block controls.")

    return " ".join(rec_parts)
