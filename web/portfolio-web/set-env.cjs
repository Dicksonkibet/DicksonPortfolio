const fs = require('fs');
const url = (process.env.API_URL || 'http://localhost:5080/api').replace(/\/+$/, '');
fs.writeFileSync('src/app/core/config.ts', `export const API = '${url}';\n`);
console.log('API set to', url);