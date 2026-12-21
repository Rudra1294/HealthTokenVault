const getCorsOptions = () => ({
  origin: process.env.CLIENT_URL || false,
  credentials: true,
});

export default getCorsOptions;
