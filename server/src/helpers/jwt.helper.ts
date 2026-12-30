import jwt, { SignOptions } from "jsonwebtoken";
import { getJwtAccessSecret, getJwtRefreshSecret } from "../config/security.config.js";

export const generateAccessToken = (payload: object): string => {
  const expiresIn = (process.env.JWT_EXPIRES_IN || "15m") as SignOptions["expiresIn"];
  return jwt.sign(payload, getJwtAccessSecret(), { expiresIn });
};

export const generateRefreshToken = (payload: object): string => {
  const expiresIn = (process.env.JWT_REFRESH_EXPIRES_IN || "7d") as SignOptions["expiresIn"];
  return jwt.sign(payload, getJwtRefreshSecret(), { expiresIn });
};

export const verifyAccessToken = (token: string): any => {
  return jwt.verify(token, getJwtAccessSecret());
};

export const verifyRefreshToken = (token: string): any => {
  return jwt.verify(token, getJwtRefreshSecret());
};
