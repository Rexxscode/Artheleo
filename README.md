# ARTHELEO

> Top-down 2D action RPG. Satu tujuan: naik level, bersihin kegelapan, tumbangkan Shadow Warden.

## Lore Singkat

Valtherion lagi chaos.  
Lo mulai dari desa perbatasan, dapet quest dari Kapten Pengawal, lanjut push ke Hutan Terlarang, lalu raid ke Dungeon Ebon Rift buat ngakhirin ancaman utama.

## Fitur Utama (Current Build)

- Lobby dengan opsi `New Game`, `Continue`, dan `Delete Save`
- Cutscene intro + dialog quest berbasis progress
- Quest chain:
  - Misi 1: bunuh 5 musuh hutan
  - Misi 2: bunuh 9 musuh rift
  - Misi 3: kalahin boss `Shadow Warden`
- Combat real-time: basic attack + skill AOE `Whirlwind Slash`
- Sistem stat: HP, stamina, attack, defense, level, EXP
- Inventory `4x5` dengan equip weapon/armor + consumable potion
- Loot drop + rarity item (`Common`, `Rare`, `Epic`, `Legendary`)
- HUD lengkap: bar HP/stamina/EXP, quest tracker, minimap, battle message
- Save system lokal (autosave + manual save)

## Kontrol Player

- `W A S D`: gerak
- `SPACE`: basic attack
- `Q`: skill `Whirlwind Slash`
- `F`: quick use potion
- `E`: interaksi NPC / portal
- `I`: buka/tutup inventory
- `K`: manual save

Kontrol lobby:
- `N`: mulai game baru
- `C`: lanjutkan save
- `R`: hapus save

## Cara Ngegas Lokal

```bash
npm install
npm run dev
```

Open di browser: `http://localhost:3000`

Build production:

```bash
npm run build
npm run start
```

## Tech Stack

- `Next.js 14`
- `Phaser 3`
- `React 18`
- `TypeScript`

## Catatan Dev

- Save disimpan di local storage browser (bukan cloud save).
- Kalau mau reset progress cepat, gunakan tombol `Hapus Save` di lobby.
