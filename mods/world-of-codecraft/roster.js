// Static profile metadata, in portrait sheet order. Story roles, not game specs.
// Blizzard bios: https://heroes-site-production-eks-prod-euw1-01.heroesofthestorm.blizzard.com/en-us/heroes/{id}/
export const roster = [
  ["malfurion", "Malfurion Stormrage", "Night Elf Archdruid", "玛法里奥·怒风", "暗夜精灵大德鲁伊", "elf-mage"],
  ["sylvanas", "Sylvanas Windrunner", "Undead Banshee Queen", "希尔瓦娜斯·风行者", "亡灵 · 女妖之王", "undead-ranger"],
  ["jaina", "Jaina Proudmoore", "Human Archmage", "吉安娜·普罗德摩尔", "人类大法师", "human-mage"],
  ["thrall", "Thrall", "Orc Shaman", "萨尔", "兽人萨满祭司", "orc-mage"],
  ["tyrande", "Tyrande Whisperwind", "Night Elf High Priestess", "泰兰德·语风", "暗夜精灵高阶女祭司", "elf-priest"],
  ["illidan", "Illidan Stormrage", "Night Elf Demon Hunter", "伊利丹·怒风", "暗夜精灵恶魔猎手", "elf-rogue"],
  ["uther", "Uther the Lightbringer", "Human Paladin", "光明使者乌瑟尔", "人类圣骑士", "human-warrior"],
  ["arthas", "Arthas Menethil", "Undead Lich King", "阿尔萨斯·米奈希尔", "亡灵 · 巫妖王", "undead-warrior"],
  ["kaelthas", "Kael'thas Sunstrider", "Blood Elf Prince", "凯尔萨斯·逐日者", "血精灵王子", "elf-mage"],
  ["valeera", "Valeera Sanguinar", "Blood Elf Rogue", "瓦莉拉·萨古纳尔", "血精灵潜行者", "elf-rogue"],
  ["garrosh", "Garrosh Hellscream", "Orc Warrior", "加尔鲁什·地狱咆哮", "兽人战士", "orc-warrior"],
  ["guldan", "Gul'dan", "Orc Warlock", "古尔丹", "兽人术士", "orc-mage"],
  ["anduin", "Anduin Wrynn", "Human Priest", "安度因·乌瑞恩", "人类牧师", "human-priest"],
  ["varian", "Varian Wrynn", "Human Warrior", "瓦里安·乌瑞恩", "人类战士", "human-warrior"],
  ["muradin", "Muradin Bronzebeard", "Dwarf Mountain King", "穆拉丁·铜须", "矮人山丘之王", "dwarf-warrior"],
  ["falstad", "Falstad Wildhammer", "Dwarf Gryphon Rider", "弗斯塔德·蛮锤", "矮人狮鹫骑士", "dwarf-ranger"],
  ["li-li", "Li Li Stormstout", "Pandaren Adventurer", "丽丽·风暴烈酒", "熊猫人冒险家", "panda-scout"],
  ["chen", "Chen Stormstout", "Pandaren Brewmaster", "陈·风暴烈酒", "熊猫人酒仙", "panda-monk"],
  ["alexstrasza", "Alexstrasza", "Red Dragon Queen", "阿莱克丝塔萨", "红龙女王", "elf-priest"],
  ["chromie", "Chromie", "Bronze Dragon", "克罗米", "青铜龙", "dwarf-mage"],
  ["medivh", "Medivh", "Human Guardian", "麦迪文", "人类守护者", "human-mage"],
  ["maiev", "Maiev Shadowsong", "Night Elf Warden", "玛维·影歌", "暗夜精灵守望者", "elf-ranger"],
  ["rexxar", "Rexxar", "Mok'Nathal Beastmaster", "雷克萨", "莫克纳萨兽王", "orc-ranger"],
  ["zuljin", "Zul'jin", "Amani Troll Warlord", "祖尔金", "阿曼尼巨魔督军", "orc-ranger"],
].map(([id, name, role, zh, desc, model], index) => ({ model, id, name, role, zh, index, tip: name + " · " + role + "\n" + zh + " · " + desc }));

export const profiles = new Map(roster.map(p => [p.id, p]));

// Reserve existing choices first. Do not recycle a disconnected machine's heroes.
export function allocate(previous, panes, ready, seed) {
  const current = new Map(panes.filter(p => p.terminal).map(p => [p.pane, p]));
  const next = {};
  const counts = new Map(roster.map(p => [p.id, 0]));
  for (const [pane, value] of Object.entries(previous)) {
    if (!counts.has(value.id) || (!current.has(pane) && ready.has(value.machine))) continue;
    next[pane] = value;
    counts.set(value.id, counts.get(value.id) + 1);
  }
  for (const [pane, p] of current) {
    if (next[pane]) continue;
    const least = Math.min(...counts.values());
    const pool = roster.filter(h => counts.get(h.id) === least);
    const id = pool[seed(pane) % pool.length].id;
    next[pane] = { id, machine: p.machine };
    counts.set(id, least + 1);
  }
  return JSON.stringify(previous) === JSON.stringify(next) ? previous : next;
}
