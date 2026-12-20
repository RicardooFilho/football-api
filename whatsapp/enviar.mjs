// Envia o texto recebido pela entrada padrão para cada destino passado como argumento.
// Destino: ID de grupo (...@g.us) ou número com DDI (só dígitos).
//
//   echo "oi" | node whatsapp/enviar.mjs 120363000000000000@g.us
//
// Sai com código 1 se qualquer envio falhar.

import { conectar, desconectar } from './conexao.mjs'

const destinos = process.argv.slice(2)
if (destinos.length === 0) {
  console.error('ERRO: informe ao menos um destino')
  process.exit(1)
}

const chunks = []
for await (const chunk of process.stdin) chunks.push(chunk)
const texto = Buffer.concat(chunks).toString('utf8').trim()
if (!texto) {
  console.error('ERRO: mensagem vazia')
  process.exit(1)
}

const paraJid = (d) => (d.includes('@') ? d : `${d.replace(/\D/g, '')}@s.whatsapp.net`)

let falhas = 0
try {
  const sock = await conectar()
  for (const destino of destinos) {
    try {
      const msg = await sock.sendMessage(paraJid(destino), { text: texto })
      console.log(`Enviado para ${destino} (id ${msg?.key?.id})`)
    } catch (err) {
      falhas++
      console.error(`ERRO ao enviar para ${destino}: ${err.message}`)
    }
  }
  await desconectar(sock)
} catch (err) {
  console.error(`ERRO: ${err.message}`)
  process.exit(1)
}

process.exit(falhas ? 1 : 0)
