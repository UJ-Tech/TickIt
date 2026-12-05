const {
  validateSignup,
  validateLogin,
  validateRefresh,
  validateForgotPassword,
  validateResetPassword,
} = require('../validators/auth.validator');

function createAuthController(authService, config) {
  async function signup(req, res) {
    const credentials = validateSignup(req.body);
    const result = await authService.signup(credentials);
    res.status(201).json(result);
  }

  async function login(req, res) {
    const credentials = validateLogin(req.body);
    const result = await authService.login(credentials);
    res.status(200).json(result);
  }

  async function refresh(req, res) {
    const payload = validateRefresh(req.body);
    const result = await authService.refresh(payload);
    res.status(200).json(result);
  }

  async function logout(req, res) {
    const result = await authService.logout(req.supabase);
    res.status(200).json(result);
  }

  async function me(req, res) {
    res.status(200).json({ user: req.user });
  }

  async function forgotPassword(req, res) {
    const payload = validateForgotPassword(req.body, config.passwordResetRedirectUrls);
    const result = await authService.forgotPassword(payload);
    res.status(200).json(result);
  }

  async function resetPassword(req, res) {
    const payload = validateResetPassword(req.body);
    const result = await authService.resetPassword(req.supabase, payload);
    res.status(200).json(result);
  }

  return {
    signup,
    login,
    refresh,
    logout,
    me,
    forgotPassword,
    resetPassword,
  };
}

module.exports = { createAuthController };

