// Pareia este servidor com o WhatsApp (uma vez só) e lista os grupos com seus IDs.
//
//   node whatsapp/parear.mjs 5511999999999   # primeira vez: mostra o código de pareamento
//   node whatsapp/parear.mjs                 # já pareado: só lista os grupos

import { conectar, desconectar } from './conexao.mjs'

const numero = process.argv[2]

try {
  const sock = await conectar({ numeroParaParear: numero, timeoutMs: 5 * 60_000 })
  console.log(`Conectado como ${sock.user?.id}`)

  const grupos = Object.values(await sock.groupFetchAllParticipating())
    .sort((a, b) => a.subject.localeCompare(b.subject))
  console.log(`\n${grupos.length} grupo(s):`)
  for (const g of grupos) console.log(`GRUPO ${g.id}  ${g.subject}`)

  await desconectar(sock)
  process.exit(0)
} catch (err) {
  console.error(`ERRO: ${err.message}`)
  process.exit(1)
}
