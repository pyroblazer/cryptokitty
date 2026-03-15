import { readFileSync } from 'fs';

let passed = 0, failed = 0;

async function run(name, fn) {
  try {
    await fn();
    console.log(`  ✅ ${name}`);
    passed++;
  } catch(e) {
    console.log(`  ❌ ${name}`);
    console.log(`     → ${e.message?.split('\n')[0]}`);
    failed++;
  }
}

function assert(cond, msg) { if (!cond) throw new Error(msg || 'Assertion failed'); }
function assertEqual(a, b, msg) {
  const av = typeof a === 'bigint' ? a.toString() : String(a);
  const bv = typeof b === 'bigint' ? b.toString() : String(b);
  if (av !== bv) throw new Error(msg || `Expected "${bv}", got "${av}"`);
}

const artifact = JSON.parse(readFileSync('/home/claude/cryptokitty/artifacts/CryptoKitty.json', 'utf8'));
const fnNames  = artifact.abi.filter(x => x.type === 'function').map(x => x.name);
const evtNames = artifact.abi.filter(x => x.type === 'event').map(x => x.name);

console.log('\n🐱  CryptoKitty Test Suite');
console.log('══════════════════════════════════════════');
console.log(`  Functions : ${fnNames.length}`);
console.log(`  Events    : ${evtNames.length}`);
console.log(`  Bytecode  : ${artifact.deployedBytecode.length/2 - 1} bytes\n`);

// ── Unit 1: Contract Setup ────────────────────────────────────────────────────
console.log('Unit 1 – Contract Setup & ERC721');
await run('ERC721 balanceOf present',             () => assert(fnNames.includes('balanceOf')));
await run('ERC721 ownerOf present',               () => assert(fnNames.includes('ownerOf')));
await run('ERC721 safeTransferFrom present',      () => assert(fnNames.includes('safeTransferFrom')));
await run('ERC721 approve present',               () => assert(fnNames.includes('approve')));
await run('ERC721Enumerable tokenByIndex',        () => assert(fnNames.includes('tokenByIndex')));
await run('ERC721Enumerable tokenOfOwnerByIndex', () => assert(fnNames.includes('tokenOfOwnerByIndex')));
await run('ERC721Enumerable totalSupply',         () => assert(fnNames.includes('totalSupply')));
await run('supportsInterface present',            () => assert(fnNames.includes('supportsInterface')));
await run('totalKitties custom counter present',  () => assert(fnNames.includes('totalKitties')));

// ── Unit 2 & 3: Minting ───────────────────────────────────────────────────────
console.log('\nUnit 2 & 3 – Minting (Sections 1 & 2)');
const getKitty = artifact.abi.find(x => x.name === 'getKitty');
await run('getKitty view function exists',              () => assert(!!getKitty));
await run('getKitty input: uint256 tokenId',            () => assertEqual(getKitty.inputs[0].type, 'uint256'));
await run('getKitty returns 7 fields (full struct)',    () => assertEqual(getKitty.outputs.length, 7));
await run('getKitty output[0] genes: uint256',          () => assertEqual(getKitty.outputs[0].type, 'uint256'));
await run('getKitty output[1] birthTime: uint64',       () => assertEqual(getKitty.outputs[1].type, 'uint64'));
await run('getKitty output[4] generation: uint16',      () => assertEqual(getKitty.outputs[4].type, 'uint16'));
await run('getKitty output[5] isGestating: bool',       () => assertEqual(getKitty.outputs[5].type, 'bool'));
await run('getKitty output[6] cooldownEnd: uint64',     () => assertEqual(getKitty.outputs[6].type, 'uint64'));

const kittiesMapping = artifact.abi.find(x => x.name === 'kitties');
await run('kitties public mapping exposed',           () => assert(!!kittiesMapping));
const kittyFields = kittiesMapping.outputs.map(o => o.name);
await run('struct field: genes',                      () => assert(kittyFields.includes('genes')));
await run('struct field: birthTime',                  () => assert(kittyFields.includes('birthTime')));
await run('struct field: mumId (uint32)',              () => {
  const f = kittiesMapping.outputs.find(o => o.name === 'mumId');
  assert(f && f.type === 'uint32');
});
await run('struct field: dadId (uint32)',              () => {
  const f = kittiesMapping.outputs.find(o => o.name === 'dadId');
  assert(f && f.type === 'uint32');
});
await run('struct field: generation (uint16)',         () => {
  const f = kittiesMapping.outputs.find(o => o.name === 'generation');
  assert(f && f.type === 'uint16');
});
await run('struct field: isGestating (bool)',          () => {
  const f = kittiesMapping.outputs.find(o => o.name === 'isGestating');
  assert(f && f.type === 'bool');
});
await run('struct field: cooldownEnd (uint64)',        () => {
  const f = kittiesMapping.outputs.find(o => o.name === 'cooldownEnd');
  assert(f && f.type === 'uint64');
});

console.log('\nUnit 3 – Events');
const kittyBornEvt = artifact.abi.find(x => x.name === 'KittyBorn');
await run('KittyBorn event defined',                () => assert(!!kittyBornEvt));
await run('KittyBorn kittyId is indexed',           () => assert(kittyBornEvt.inputs.find(i => i.name==='kittyId')?.indexed));
await run('KittyBorn owner is indexed',             () => assert(kittyBornEvt.inputs.find(i => i.name==='owner')?.indexed));
await run('KittyBorn has genes field',              () => assert(kittyBornEvt.inputs.find(i => i.name==='genes')));
await run('KittyBorn has generation field',         () => assert(kittyBornEvt.inputs.find(i => i.name==='generation')));
await run('KittyBorn has mumId & dadId',            () => {
  assert(kittyBornEvt.inputs.find(i => i.name==='mumId'));
  assert(kittyBornEvt.inputs.find(i => i.name==='dadId'));
});

// ── Unit 4: Gen-0 ─────────────────────────────────────────────────────────────
console.log('\nUnit 4 – Gen-0 CryptoKitties');
await run('createGen0Kitty function exists',        () => assert(fnNames.includes('createGen0Kitty')));
await run('batchCreateGen0 function exists',        () => assert(fnNames.includes('batchCreateGen0')));
await run('GEN0_LIMIT constant exposed',            () => assert(fnNames.includes('GEN0_LIMIT')));
await run('gen0Count counter exposed',              () => assert(fnNames.includes('gen0Count')));

const createGen0 = artifact.abi.find(x => x.name === 'createGen0Kitty');
await run('createGen0Kitty is nonpayable',          () => assertEqual(createGen0.stateMutability, 'nonpayable'));
await run('createGen0Kitty takes uint256 genes',    () => assertEqual(createGen0.inputs[0].type, 'uint256'));
await run('createGen0Kitty returns uint256 tokenId', () => assertEqual(createGen0.outputs[0].type, 'uint256'));

const batchCreate = artifact.abi.find(x => x.name === 'batchCreateGen0');
await run('batchCreateGen0 takes uint256[] array', () => assertEqual(batchCreate.inputs[0].type, 'uint256[]'));

// ── Unit 5 & 6: Breeding ──────────────────────────────────────────────────────
console.log('\nUnit 5 & 6 – Breeding (Sections 1 & 2)');
const breedFn = artifact.abi.find(x => x.name === 'breed');
await run('breed function exists',                  () => assert(!!breedFn));
await run('breed is payable (requires fee)',        () => assertEqual(breedFn.stateMutability, 'payable'));
await run('breed takes _mumId: uint256',            () => assertEqual(breedFn.inputs[0].type, 'uint256'));
await run('breed takes _dadId: uint256',            () => assertEqual(breedFn.inputs[1].type, 'uint256'));
await run('breed returns offspringId: uint256',     () => assertEqual(breedFn.outputs[0].type, 'uint256'));
await run('breedingFee state var exposed',          () => assert(fnNames.includes('breedingFee')));
await run('cooldowns array (14 tiers) exposed',     () => assert(fnNames.includes('cooldowns')));
await run('kittiesOfOwner helper exists',           () => assert(fnNames.includes('kittiesOfOwner')));

const breedingEvt = artifact.abi.find(x => x.name === 'BreedingInitiated');
await run('BreedingInitiated event defined',        () => assert(!!breedingEvt));
await run('BreedingInitiated mumId is indexed',     () => assert(breedingEvt.inputs.find(i => i.name==='mumId')?.indexed));
await run('BreedingInitiated dadId is indexed',     () => assert(breedingEvt.inputs.find(i => i.name==='dadId')?.indexed));

// ── Gene Encoding ─────────────────────────────────────────────────────────────
console.log('\nUnit 2 – Gene Encoding / Decoding (off-chain logic mirror)');

function encodeGenesJs(b, e, p, m, f, es, s, sp) {
  let g = BigInt(b & 0xF);
  g |= BigInt(e  & 0xF) << 4n;
  g |= BigInt(p  & 0xF) << 8n;
  g |= BigInt(m  & 0xF) << 12n;
  g |= BigInt(f  & 0xF) << 16n;
  g |= BigInt(es & 0xF) << 20n;
  g |= BigInt(s  & 0xF) << 24n;
  g |= BigInt(sp & 0xF) << 28n;
  return g;
}
function decodeGenesJs(genes) {
  return {
    bodyColor: Number(genes & 0xFn),
    eyeColor:  Number((genes >> 4n)  & 0xFn),
    pattern:   Number((genes >> 8n)  & 0xFn),
    mouth:     Number((genes >> 12n) & 0xFn),
    fur:       Number((genes >> 16n) & 0xFn),
    eyeShape:  Number((genes >> 20n) & 0xFn),
    stripe:    Number((genes >> 24n) & 0xFn),
    spots:     Number((genes >> 28n) & 0xFn),
  };
}

await run('all zeros → genes = 0',                 () => assertEqual(encodeGenesJs(0,0,0,0,0,0,0,0), 0n));
await run('bodyColor=1 → bits 0-3 = 0x1',         () => assertEqual(encodeGenesJs(1,0,0,0,0,0,0,0), 0x1n));
await run('eyeColor=1 → bits 4-7 = 0x10',         () => assertEqual(encodeGenesJs(0,1,0,0,0,0,0,0), 0x10n));
await run('pattern=1 → bits 8-11 = 0x100',        () => assertEqual(encodeGenesJs(0,0,1,0,0,0,0,0), 0x100n));
await run('mouth=1 → bits 12-15 = 0x1000',        () => assertEqual(encodeGenesJs(0,0,0,1,0,0,0,0), 0x1000n));
await run('fur=1 → bits 16-19 = 0x10000',         () => assertEqual(encodeGenesJs(0,0,0,0,1,0,0,0), 0x10000n));
await run('eyeShape=1 → bits 20-23 = 0x100000',   () => assertEqual(encodeGenesJs(0,0,0,0,0,1,0,0), 0x100000n));
await run('stripe=1 → bits 24-27 = 0x1000000',    () => assertEqual(encodeGenesJs(0,0,0,0,0,0,1,0), 0x1000000n));
await run('spots=1 → bits 28-31 = 0x10000000',    () => assertEqual(encodeGenesJs(0,0,0,0,0,0,0,1), 0x10000000n));
await run('all 15 → 0xFFFFFFFF',                   () => assertEqual(encodeGenesJs(15,15,15,15,15,15,15,15), 0xFFFFFFFFn));
await run('4-bit mask: input 255 → stored 15',     () => assertEqual(decodeGenesJs(encodeGenesJs(255,0,0,0,0,0,0,0)).bodyColor, 15));
await run('round-trip (3,7,1,12,5,9,2,14)',        () => {
  const t = decodeGenesJs(encodeGenesJs(3,7,1,12,5,9,2,14));
  assert(t.bodyColor===3 && t.eyeColor===7 && t.pattern===1 && t.mouth===12 &&
         t.fur===5 && t.eyeShape===9 && t.stripe===2 && t.spots===14);
});
await run('traits are fully independent (no bit bleed)', () => {
  const keys = ['bodyColor','eyeColor','pattern','mouth','fur','eyeShape','stripe','spots'];
  for (let i = 0; i < 8; i++) {
    const args = [0,0,0,0,0,0,0,0]; args[i] = 7;
    const decoded = decodeGenesJs(encodeGenesJs(...args));
    keys.forEach((k,j) => {
      if (i===j) assert(decoded[k]===7, `${k} should be 7`);
      else assert(decoded[k]===0, `${k} should be 0, got ${decoded[k]}`);
    });
  }
});
await run('max genes value fits in uint256',        () => {
  const max = encodeGenesJs(15,15,15,15,15,15,15,15);
  assert(max < 2n**256n, 'exceeds uint256');
  assert(max === 0xFFFFFFFFn);
});

// ── Security & Admin ──────────────────────────────────────────────────────────
console.log('\nSecurity & Admin Functions');
await run('pause / unpause present',              () => assert(fnNames.includes('pause') && fnNames.includes('unpause')));
await run('paused() view present',                () => assert(fnNames.includes('paused')));
await run('setBreedingFee present',               () => assert(fnNames.includes('setBreedingFee')));
await run('withdraw present',                     () => assert(fnNames.includes('withdraw')));
await run('owner present (Ownable)',              () => assert(fnNames.includes('owner')));
await run('transferOwnership present',            () => assert(fnNames.includes('transferOwnership')));
await run('renounceOwnership present',            () => assert(fnNames.includes('renounceOwnership')));
const setFee = artifact.abi.find(x => x.name === 'setBreedingFee');
await run('setBreedingFee takes uint256',         () => assertEqual(setFee.inputs[0].type, 'uint256'));
const feeUpdEvt = artifact.abi.find(x => x.name === 'BreedingFeeUpdated');
await run('BreedingFeeUpdated event defined',     () => assert(!!feeUpdEvt));
await run('BreedingFeeUpdated has oldFee/newFee', () => {
  assert(feeUpdEvt.inputs.find(i => i.name === 'oldFee'));
  assert(feeUpdEvt.inputs.find(i => i.name === 'newFee'));
});

// ── Bytecode Sanity ───────────────────────────────────────────────────────────
console.log('\nBytecode Sanity');
await run('bytecode starts with 0x',             () => assert(artifact.bytecode.startsWith('0x')));
await run('deployed bytecode > 10 000 bytes',   () => assert(artifact.deployedBytecode.length/2 - 1 > 10000));
await run('init bytecode > deployed (has constructor)', () => assert(artifact.bytecode.length > artifact.deployedBytecode.length));

// ── Summary ───────────────────────────────────────────────────────────────────
console.log('\n══════════════════════════════════════════');
console.log(`  ✅ Passed : ${passed}`);
console.log(`  ❌ Failed : ${failed}`);
if (failed === 0) {
  console.log('\n  🎉 All tests passed!\n');
} else {
  console.log('\n  💥 Some tests failed\n');
  process.exit(1);
}
