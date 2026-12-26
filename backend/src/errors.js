// PostgreSQL messages and details can quote the row being written, so only the
// error's kind and where it happened are logged for database errors.
export function safeError(err) {
  const fromDatabase = Boolean(err.severity);
  return {
    type: err.name,
    code: err.code,
    constraint: err.constraint,
    table: err.table,
    message: fromDatabase ? undefined : err.message,
    stack: err.stack?.split('\n').filter((line) => line.trim().startsWith('at ')).join('\n'),
  };
}

const CLIENT_MESSAGES = {
  413: 'That request is too large.',
  429: 'Too many requests. Please wait a few minutes and try again.',
};

export function errorHandler(err, request, reply) {
  const status = err.statusCode;
  if (status >= 400 && status < 500) {
    return reply.code(status).send({ error: CLIENT_MESSAGES[status] ?? 'The request could not be read.' });
  }
  request.log.error({ failure: safeError(err) }, 'request failed');
  return reply.code(500).send({ error: 'Something went wrong. Please try again.' });
}
