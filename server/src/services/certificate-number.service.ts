import mongoose from "mongoose";
import { CertificateNumberSequence } from "../models/certificate-number-sequence.model.js";

export class CertificateNumberService {
  /**
   * Atomically allocates a unique, non-reusable certificate number.
   * Example: NUV-CERT-2026-000001
   */
  static async allocateNextNumber(
    prefix = "NUV-CERT",
    session: mongoose.ClientSession | null = null
  ): Promise<string> {
    const cleanPrefix = (prefix || "NUV-CERT").toUpperCase().replace(/[^A-Z0-9-]/g, "");
    const year = new Date().getFullYear();

    const opts: mongoose.QueryOptions = {
      upsert: true,
      new: true,
      setDefaultsOnInsert: true,
    };
    if (session) {
      opts.session = session;
    }

    const seqDoc = await CertificateNumberSequence.findOneAndUpdate(
      { prefix: cleanPrefix, year },
      { $inc: { currentSeq: 1 } },
      opts
    );

    if (!seqDoc) {
      throw new Error("Failed to allocate certificate number sequence.");
    }

    const padded = String(seqDoc.currentSeq).padStart(6, "0");
    return `${cleanPrefix}-${year}-${padded}`;
  }
}
