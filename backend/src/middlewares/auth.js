import { User, USER_STATUS } from '../models/User.js';
import { AppError } from '../utils/AppError.js';
import { verifyToken } from '../utils/token.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const optionalAuth = asyncHandler(async (req, res, next) => {
  const header = req.headers.authorization;
  if (header?.startsWith('Bearer ')) {
    try {
      const user = await User.findById(verifyToken(header.split(' ')[1]).id);
      if (user?.status === USER_STATUS.ACTIVE) req.user = user;
    } catch {
    }
  }
  next();
});

export const authenticate = asyncHandler(async (req, res, next) => {
  const header = req.headers.authorization;

  if (!header || !header.startsWith('Bearer ')) {
    throw new AppError('Debes iniciar sesión', 401);
  }

  const token = header.split(' ')[1];

  let payload;
  try {
    payload = verifyToken(token);
  } catch {
    throw new AppError('Token inválido o expirado', 401);
  }

  const user = await User.findById(payload.id);
  if (!user || user.status !== USER_STATUS.ACTIVE) {
    throw new AppError('Debes iniciar sesión', 401);
  }

  req.user = user;
  next();
});