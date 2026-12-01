// Throw this anywhere in a route/controller; the error middleware turns it
// into a JSON response with the right HTTP status code.
export class ApiError extends Error {
  constructor(statusCode, message) {
    super(message);
    this.statusCode = statusCode;
  }

  static badRequest(msg = 'Bad request') {
    return new ApiError(400, msg);
  }
  static unauthorized(msg = 'Please log in to continue') {
    return new ApiError(401, msg);
  }
  static notFound(msg = 'Not found') {
    return new ApiError(404, msg);
  }
}
