const S = require('../lib/server');
module.exports = (req, res) => { S.clearSession(res); res.writeHead(302, { Location: '/login' }); res.end(); };
