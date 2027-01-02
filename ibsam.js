if (text.startsWith('.unfollow')) {
  const jid = text.split(' ')[1]
  if (!jid) return reply('Weka ID ya channel, mfano: .unfollow 120363xxxx@newsletter')

  const channelJid = jid.endsWith('@newsletter') ? jid : jid + '@newsletter'
  await sock.newsletterUnfollow(channelJid)
  reply('✅ Nime-unfollow hiyo channel')
}
