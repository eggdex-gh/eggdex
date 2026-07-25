/**
 * Mint eggregator invite codes.
 *
 * Usage:
 *   SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... npx tsx scripts/invite.ts create --label "Alice" [--max-uses 50]
 *   npx tsx scripts/invite.ts list
 *   npx tsx scripts/invite.ts deactivate --id <uuid>
 */
import { createClient } from '@supabase/supabase-js'
import { createHash, randomInt } from 'node:crypto'
import { resolve } from 'node:path'
import { config } from 'dotenv'

config({ path: resolve(process.cwd(), '.env.local') })
config({ path: resolve(process.cwd(), '.env') })

const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL
const key = process.env.SUPABASE_SERVICE_ROLE_KEY

if (!url || !key) {
  console.error('Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.')
  process.exit(1)
}

const supabase = createClient(url, key, { auth: { persistSession: false } })

/**
 * Bare SHA-256 with no salt is acceptable here only because the code itself is
 * high-entropy random; it is not a user-chosen password.
 */
function hashCode(code: string): string {
  return createHash('sha256').update(code.trim().toUpperCase()).digest('hex')
}

/** Crockford-style base32 minus I/L/O/U so codes survive being read aloud. */
const CODE_ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'
const CODE_GROUPS = 3
const CODE_GROUP_LEN = 5

/**
 * EGG-XXXXX-XXXXX-XXXXX — 15 base32 chars, ~75 bits.
 *
 * The previous format was 4 random bytes (~32 bits), which is within reach of
 * sustained online guessing against the submit endpoint. Existing codes keep
 * working: only generation changed, and the hash scheme is untouched.
 */
function generateCode(): string {
  const groups: string[] = []
  for (let g = 0; g < CODE_GROUPS; g++) {
    let group = ''
    for (let i = 0; i < CODE_GROUP_LEN; i++) {
      // randomInt is rejection-sampled, so no modulo bias.
      group += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)]
    }
    groups.push(group)
  }
  return `EGG-${groups.join('-')}`
}

function parseArgs(argv: string[]) {
  const [cmd, ...rest] = argv
  const flags: Record<string, string> = {}
  for (let i = 0; i < rest.length; i++) {
    if (rest[i].startsWith('--')) {
      flags[rest[i].slice(2)] = rest[i + 1] ?? 'true'
      i++
    }
  }
  return { cmd, flags }
}

async function createInvite(label: string, maxUses?: number) {
  const code = generateCode()
  const code_hash = hashCode(code)
  const { data, error } = await supabase
    .from('invite_codes')
    .insert({
      code_hash,
      label,
      active: true,
      max_uses: maxUses ?? null,
      uses_count: 0,
    })
    .select('id, label, max_uses, created_at')
    .single()

  if (error) {
    console.error(error)
    process.exit(1)
  }

  console.log('\nEggregator invite created')
  console.log('─────────────────────────')
  console.log(`ID:        ${data.id}`)
  console.log(`Label:     ${data.label}`)
  console.log(`Max uses:  ${data.max_uses ?? 'unlimited'}`)
  console.log(`Code:      ${code}`)
  console.log('\nEmail this code to your eggregator. It is shown once.\n')
}

async function listInvites() {
  const { data, error } = await supabase
    .from('invite_codes')
    .select('id, label, active, max_uses, uses_count, created_at, last_used_at')
    .order('created_at', { ascending: false })

  if (error) {
    console.error(error)
    process.exit(1)
  }

  console.table(data ?? [])
}

async function deactivate(id: string) {
  const { error } = await supabase.from('invite_codes').update({ active: false }).eq('id', id)
  if (error) {
    console.error(error)
    process.exit(1)
  }
  console.log(`Deactivated ${id}`)
}

async function main() {
  const { cmd, flags } = parseArgs(process.argv.slice(2))
  if (cmd === 'create') {
    if (!flags.label) {
      console.error('Required: --label "Name"')
      process.exit(1)
    }
    const max = flags['max-uses'] ? Number(flags['max-uses']) : undefined
    await createInvite(flags.label, max)
  } else if (cmd === 'list') {
    await listInvites()
  } else if (cmd === 'deactivate') {
    if (!flags.id) {
      console.error('Required: --id <uuid>')
      process.exit(1)
    }
    await deactivate(flags.id)
  } else {
    console.log(`Usage:
  npx tsx scripts/invite.ts create --label "Alice" [--max-uses 50]
  npx tsx scripts/invite.ts list
  npx tsx scripts/invite.ts deactivate --id <uuid>`)
  }
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
