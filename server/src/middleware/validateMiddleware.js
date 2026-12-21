const validateMiddleware = (schema) => (req, res, next) => {
  const result = schema.safeParse(req.body);

  if (!result.success) {
    const errors = result.error.issues.reduce((fieldErrors, issue) => {
      const field = issue.path.join('.') || 'body';
      fieldErrors[field] ??= [];
      fieldErrors[field].push(issue.message);
      return fieldErrors;
    }, {});

    res.status(400).json({
      success: false,
      message: 'Request validation failed.',
      errors,
      data: null,
    });
    return;
  }

  req.body = result.data;
  next();
};

export default validateMiddleware;
