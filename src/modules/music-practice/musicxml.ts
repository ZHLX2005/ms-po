// MusicXML ⇄ 跟手练习谱的统一入口。
//
// 实现在 musicxml-common（共用换算）/ musicxml-import（导入）/ musicxml-export（导出），
// 这里只做 re-export，调用方（action / 测试）继续从 './musicxml.js' 取。
export { keyOfFifths, fifthsOfKey } from './musicxml-common.js';
export { musicXmlToScore, type MusicXmlImport } from './musicxml-import.js';
export { scoreToMusicXml, ensureTempoInXml } from './musicxml-export.js';
