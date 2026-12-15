import { describe, expect, it } from 'vitest'
import { toPsPath } from './registry'
import { isInside, splitArgs } from './util'

describe('splitArgs', () => {
  it('trennt an Leerzeichen und beachtet Anführungszeichen', () => {
    expect(splitArgs('-windowed -w 1920 "C:\\My Saves\\slot 1"')).toEqual(['-windowed', '-w', '1920', 'C:\\My Saves\\slot 1'])
  })
  it('gibt bei leerer Eingabe nichts zurück', () => {
    expect(splitArgs('')).toEqual([])
    expect(splitArgs('   ')).toEqual([])
  })
})

describe('isInside', () => {
  it('erkennt Dateien im Ordner, unabhängig von Groß-/Kleinschreibung', () => {
    expect(isInside('D:\\SteamLibrary\\steamapps\\common\\Game\\bin\\game.exe', 'd:\\steamlibrary\\steamapps\\common\\game')).toBe(true)
  })
  it('verwechselt keine Ordner mit gleichem Anfang', () => {
    expect(isInside('C:\\Games2\\x.exe', 'C:\\Games')).toBe(false)
  })
  it('kommt mit abschließendem Backslash klar', () => {
    expect(isInside('C:\\Games\\a\\x.exe', 'C:\\Games\\a\\')).toBe(true)
  })
})

describe('toPsPath', () => {
  it('wandelt Kurzformen um und maskiert Anführungszeichen', () => {
    expect(toPsPath('HKLM\\SOFTWARE\\GOG.com\\Games')).toBe("'Registry::HKEY_LOCAL_MACHINE\\SOFTWARE\\GOG.com\\Games'")
    expect(toPsPath("HKCU\\Software\\It's")).toBe("'Registry::HKEY_CURRENT_USER\\Software\\It''s'")
  })
})
