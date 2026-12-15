import { describe, expect, it } from 'vitest'
import { obj, parseVdf, str } from './vdf'

describe('parseVdf', () => {
  it('liest verschachtelte Steam-Bibliotheken', () => {
    const text = `
"libraryfolders"
{
	"0"
	{
		"path"		"C:\\\\Program Files (x86)\\\\Steam"
		"apps"
		{
			"228980"		"261317200"
		}
	}
	"1"
	{
		"path"		"D:\\\\SteamLibrary"
	}
}`
    const vdf = parseVdf(text)
    const folders = obj(vdf.libraryfolders)
    expect(str(obj(folders['0']).path)).toBe('C:\\Program Files (x86)\\Steam')
    expect(str(obj(folders['1']).path)).toBe('D:\\SteamLibrary')
    expect(str(obj(obj(folders['0']).apps)['228980'])).toBe('261317200')
  })

  it('liest ein App-Manifest mit Sonderzeichen und maskierten Anführungszeichen', () => {
    const text = `"AppState"
{
	"appid"		"814380"
	"name"		"Sekiro™: \\"Shadows\\" Die Twice"
	"StateFlags"		"4"
	"installdir"		"Sekiro"
}`
    const state = obj(parseVdf(text).AppState)
    expect(str(state.appid)).toBe('814380')
    expect(str(state.name)).toBe('Sekiro™: "Shadows" Die Twice')
    expect(str(state.StateFlags)).toBe('4')
  })

  it('verkraftet kaputte Dateien ohne Absturz', () => {
    expect(() => parseVdf('"AppState" { "appid" "1" }}}')).not.toThrow()
    expect(parseVdf('')).toEqual({})
  })
})
