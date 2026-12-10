export const validateBody = (requiredFields) => (req, res, next) => {
  const missingFields = requiredFields.filter((field) => {
    const value = req.body?.[field];
    return value === undefined || value === null || (typeof value === 'string' && !value.trim());
  });

  if (missingFields.length > 0) {
    return res.status(400).json({
      message: 'Please provide all required fields',
      fields: missingFields
    });
  }

  next();
};

export const validateEmail = (req, res, next) => {
  if (typeof req.body.email !== 'string') {
    return res.status(400).json({ message: 'Email must be a string' });
  }

  const email = req.body.email.trim();
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  if (!emailPattern.test(email)) {
    return res.status(400).json({ message: 'Please provide a valid email address' });
  }

  req.body.email = email;
  next();
};
