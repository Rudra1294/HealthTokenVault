const normalizeClientOrigins = (value) => {
  if (!value) return [];
  return [...new Set(
    value
      .split(',')
      .map((origin) => origin.trim())
      .filter(Boolean)
      .map((origin) => origin.replace(/\/+$/, '')),
  )];
};

const getCorsOptions = () => {
  const origins = normalizeClientOrigins(process.env.CLIENT_URL);
  return {
    origin: origins.length > 0
      ? (origin, callback) => {
          if (!origin || origins.includes(origin.replace(/\/+$/, ''))) {
            callback(null, true);
            return;
          }
          callback(new Error('Origin not allowed by CORS'));
        }
      : false,
    credentials: true,
  };
};

export default getCorsOptions;
export { normalizeClientOrigins };
