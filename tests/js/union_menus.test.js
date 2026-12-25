// The menus of the plugins (mods/union/lib/menus.js): a namespace block of zParserExtender, as zUnionMenu.d of Union has it, and the
// scripts of the other parsers, which are not menus.
"use strict";
const test = require("node:test");
const assert = require("node:assert");
const { createMenus } = require("../../mods/union/lib/menus.js");

test("menus: the entries in a namespace block, the scripts of the game are left alone", () => {
    const menu = `META
{
  Parser = Menu;
};

namespace zUnionMenu
{
  instance MenuItem_Union_Auto_Test(C_MENU_ITEM_DEF)
  {
    text[0] = "Test plugin";
    text[1] = "its options";
    onSelAction[0] = SEL_ACTION_STARTMENU;
    onSelAction_S[0] = "Menu_Opt_Test";
  };
  instance Menu_Opt_Test(C_MENU_DEF)
  {
    items[0] = "MenuItem_Test_Title";
  };
  instance MenuItem_Test_Title(C_MENU_ITEM_DEF)
  {
    text[0] = "The options of the test";
    flags = IT_CHROMAKEYED | IT_TRANSPARENT;
  };
};`;
    const game = `namespace zUnionTrigger
{
  class zCTrigger { var int x; };
  func void Do(var zCTrigger t) { t.x += 1; };
};`;
    const logs = [];
    const m = createMenus({
        sources: [{ name: "ZUNIONMENU.D", where: "Union.vdf", text: menu }, { name: "ZUNIONTRIGGER.D", where: "Union.vdf", text: game },
                  { name: "ZUNIONVOB.D", where: "Union.vdf", text: `META { Parser = Game; };\n${game}` }],
        game: "G2", language: "en", log: t => logs.push(t)
    });
    assert.deepEqual(logs, [], "nothing is wrong: the script of the game is not read as a menu");
    assert.equal(m.entries.length, 1);
    assert.equal(m.entries[0].label, "Test plugin");
    assert.equal(m.entries[0].menu.toUpperCase(), "ZUNIONMENU:MENU_OPT_TEST");
    const page = m.open(m.entries[0].menu);
    assert.equal(page.title, "The options of the test");
});
