const net = require('net');

const [host, port, timeoutMs = '60000'] = process.argv.slice(2);
const deadline = Date.now() + Number(timeoutMs);

if (!host || !port) {
  console.error('Usage: node wait-for.js <host> <port> [timeoutMs]');
  process.exit(1);
}

function tryConnect() {
  const socket = net.createConnection(Number(port), host);

  socket.on('connect', () => {
    socket.end();
    process.exit(0);
  });

  socket.on('error', () => {
    socket.destroy();
    if (Date.now() >= deadline) {
      console.error(`Timed out waiting for ${host}:${port}`);
      process.exit(1);
    }
    setTimeout(tryConnect, 1000);
  });
}

tryConnect();
