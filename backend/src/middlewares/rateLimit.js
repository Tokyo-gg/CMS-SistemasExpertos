import { rateLimit } from 'express-rate-limit';

const limiter = (windowMinutes, limit, message, options = {}) =>
  rateLimit({
    windowMs: windowMinutes * 60 * 1000,
    limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    handler: (req, res) => res.status(429).json({ success: false, message }),
    ...options,
  });

export const loginLimiter = limiter(
  15,
  10,
  'Demasiados intentos fallidos. Espera unos minutos antes de volver a intentarlo.',
  { skipSuccessfulRequests: true },
);

export const registerLimiter = limiter(
  60,
  20,
  'Se crearon demasiadas cuentas desde esta conexión. Intenta más tarde.',
);
