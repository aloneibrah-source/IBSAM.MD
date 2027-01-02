const { default: makeWASocket, useMultiFileAuthState, DisconnectReason, fetchLatestBaileysVersion } = require('@whiskeysockets/baileys');
const pino = require('pino');
const express = require('express');

const OWNER = "255616360461";
const PREFIX = '.';

const app = express();
app.get('/', (req, res) => res.send('Ibsam MD is running'));
app.listen(process.env.PORT || 3000);

async function startBot() {
  const { state, saveCreds } = await useMultiFileAuthState('session7');
  const { version } = await fetchLatestBaileysVersion();
  let requested = false;

  const sock = makeWASocket({
    version,
    logger: pino({ level: 'silent' }),
    auth: state,
    browser: ['Ubuntu', 'Chrome', '20.0.04'],
    defaultQueryTimeoutMs: undefined
  });

  sock.ev.on('creds.update', saveCreds);

  sock.ev.on('connection.update', async (update) => {
    const { connection, lastDisconnect, qr } = update;

    if (qr && !requested && !sock.authState.creds.registered) {
      requested = true;
      try {
        const code = await sock.requestPairingCode(OWNER);
        console.log('PAIRING CODE:',
