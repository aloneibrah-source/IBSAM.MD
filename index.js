const { default: makeWASocket, useMultiFileAuthState, DisconnectReason, fetchLatestBaileysVersion, Browsers } = require('@whiskeysockets/baileys');
const pino = require('pino');
const express = require('express');

const app = express();
app.get('/', (req, res) => res.send('IBSAM-MD iko online'));
app.listen(process.env.PORT || 8080, () => console.log('Website iko port ' + (process.env.PORT || 8080)));

const OWNER = (process.env.OWNER_NUMBER || '').replace(/[^0-9]/g, '');
let pairingRequested = false;

async function startBot() {
  const { state, saveCreds } = await useMultiFileAuthState('./auth');
  const { version } = await fetchLatestBaileysVersion();
  console.log('WA version: ' + version.join('.'));

  const sock = makeWASocket({
    version,
    auth: state,
    logger: pino({ level: 'silent' }),
    browser: ['Ibsam MD', 'Desktop', '3.0'],
    printQRInTerminal: false
  });

  if (!sock.authState.creds.registered && !pairingRequested) {
    pairingRequested = true;
    setTimeout(async () => {
      try {
        const code = await sock.requestPairingCode(OWNER);
        console.log('PAIRING CODE YAKO: ' + code);
      } catch (e) {
        console.log('Pairing imeshindikana: ' + e.message);
        pairingRequested = false;
      }
    }, 3000);
  }

  sock.ev.on('creds.update', saveCreds);

  sock.ev.on('connection.update', (update) => {
    const { connection, lastDisconnect } = update;
    if (connection === 'open') console.log('IBSAM-MD IMEUNGANIKA NA WHATSAPP!');
    if (connection === 'close') {
      const code = lastDisconnect?.error?.output?.statusCode;
      console.log('Imefungwa, code: ' + code);
      if (code !== DisconnectReason.loggedOut) {
        pairingRequested = false;
        setTimeout(startBot, 5000);
      }
    }
  });

  sock.ev.on('messages.upsert', async ({ messages }) => {
    const msg = messages[0];
    if (!msg.message || msg.key.fromMe) return;
    const from = msg.key.remoteJid;
    const text = msg.message.conversation || msg.message.extendedTextMessage?.text || '';
    if (!text.startsWith('.')) return;
    const cmd = text.slice(1).trim().toLowerCase();
    if (cmd === 'ping') {
      await sock.sendMessage(from, { text: 'Pong! IBSAM-MD iko online.' });
    } else if (cmd === 'menu' || cmd === 'alive') {
      await sock.sendMessage(from, { text: '*IBSAM-MD*\n\n.ping - jaribu bot\n.menu - orodha hii\n.alive - bot iko hai?' });
    }
  });
}

startBot();
