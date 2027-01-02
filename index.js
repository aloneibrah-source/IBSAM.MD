const { default: makeWASocket, useMultiFileAuthState, DisconnectReason, fetchLatestBaileysVersion } = require('@whiskeysockets/baileys');
const pino = require('pino');
const express = require('express');

const OWNER = "255616360461";
const PREFIX = '.';
let qrCode = '';

const app = express();
app.get('/', (req, res) => res.send('Ibsam MD is running'));
app.get('/qr', (req, res) => {
  if (!qrCode) return res.send('QR bado, subiri sekunde 10 refresh');
  res.redirect('https://api.qrserver.com/v1/create-qr-code/?size=500x500&data=' + encodeURIComponent(qrCode));
});
app.listen(process.env.PORT || 3000);

async function startBot() {
  const { state, saveCreds } = await useMultiFileAuthState('session6');
  const { version } = await fetchLatestBaileysVersion();

  const sock = makeWASocket({
    version,
    logger: pino({ level: 'silent' }),
    auth: state,
    browser: ['Ubuntu', 'Chrome', '20.0.04']
  });

  sock.ev.on('creds.update', saveCreds);

  sock.ev.on('connection.update', (update) => {
    const { connection, lastDisconnect, qr } = update;
    if (qr) { qrCode = qr; console.log('QR imetoka, fungua /qr'); }
    if (connection === 'open') { qrCode = ''; console.log('Bot imeunganika!'); }
    if (connection === 'close') {
      const shouldReconnect = lastDisconnect?.error?.output?.statusCode !== DisconnectReason.loggedOut;
      if (shouldReconnect) startBot();
    }
  });

  sock.ev.on('messages.upsert', async ({ messages }) => {
    const msg = messages[0];
    if (!msg.message || msg.key.fromMe) return;
    const from = msg.key.remoteJid;
    const text = msg.message.conversation || msg.message.extendedTextMessage?.text || '';
    if (text === PREFIX + 'ping') await sock.sendMessage(from, { text: 'Pong! Bot inafanya kazi.' });
    if (text === PREFIX + 'menu') await sock.sendMessage(from, { text: '*IBSAM MD*\n\n.ping\n.menu' });
  });
}

startBot();
