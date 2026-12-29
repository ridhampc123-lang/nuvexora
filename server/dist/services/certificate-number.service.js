"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CertificateNumberService = void 0;
const certificate_number_sequence_model_js_1 = require("../models/certificate-number-sequence.model.js");
class CertificateNumberService {
    /**
     * Atomically allocates a unique, non-reusable certificate number.
     * Example: NUV-CERT-2026-000001
     */
    static async allocateNextNumber(prefix = "NUV-CERT", session = null) {
        const cleanPrefix = (prefix || "NUV-CERT").toUpperCase().replace(/[^A-Z0-9-]/g, "");
        const year = new Date().getFullYear();
        const opts = {
            upsert: true,
            new: true,
            setDefaultsOnInsert: true,
        };
        if (session) {
            opts.session = session;
        }
        const seqDoc = await certificate_number_sequence_model_js_1.CertificateNumberSequence.findOneAndUpdate({ prefix: cleanPrefix, year }, { $inc: { currentSeq: 1 } }, opts);
        if (!seqDoc) {
            throw new Error("Failed to allocate certificate number sequence.");
        }
        const padded = String(seqDoc.currentSeq).padStart(6, "0");
        return `${cleanPrefix}-${year}-${padded}`;
    }
}
exports.CertificateNumberService = CertificateNumberService;
