// 内置角色。想加新品种，照着下面的格式加一项即可（详见 docs/角色制作指南.md）。
// traits 是性格（最多两个）：lazy 懒洋洋、sleepy 贪睡、glutton 贪吃、curious 好奇、playful 调皮、aloof 高冷、clingy 黏人、timid 胆小。
(function (root) {
  const DP = root.DP || (root.DP = {});

  DP.PRESETS = [
    // ---- 猫 ----
    { id: 'cat-orange', name: '橘猫', species: 'cat', pattern: 'tabby', fur: '#f5a65b', patternColor: '#d9772f', belly: '#fff3e3', eye: '#8db43a', traits: ['glutton', 'lazy'] },
    { id: 'cat-lihua', name: '狸花猫', species: 'cat', pattern: 'tabby', fur: '#b8a283', patternColor: '#5a4636', belly: '#f4ecdf', eye: '#c7c23a', traits: ['curious', 'playful'] },
    { id: 'cat-black', name: '黑猫', species: 'cat', pattern: 'solid', fur: '#2f2c35', belly: '#2f2c35', eye: '#f2c94c', nose: '#5b4b58', earInner: '#6e5363', traits: ['aloof'] },
    { id: 'cat-siamese', name: '暹罗猫', species: 'cat', pattern: 'points', fur: '#f4e8d3', patternColor: '#5b4234', belly: '#fbf5ea', eye: '#5aa2ea', nose: '#4a3830', earInner: '#8a6e62', traits: ['clingy', 'curious'] },
    { id: 'cat-blue', name: '英短蓝猫', species: 'cat', pattern: 'solid', fur: '#8f9bab', belly: '#a9b3c0', eye: '#f2a93b', nose: '#6b7384', earInner: '#c3a2ac', traits: ['sleepy', 'lazy'] },
    { id: 'cat-calico', name: '三花猫', species: 'cat', pattern: 'calico', fur: '#fffdf8', patternColor: '#f0a04b', patternColor2: '#3b3338', belly: '#ffffff', eye: '#7fb24a', traits: ['playful', 'clingy'] },
    { id: 'cat-tuxedo', name: '奶牛猫', species: 'cat', pattern: 'cow', fur: '#fffdf8', patternColor2: '#2f2c35', belly: '#ffffff', eye: '#9bc53d', traits: ['playful', 'glutton'] },
    { id: 'cat-tux', name: '燕尾服猫', species: 'cat', pattern: 'tuxedo', fur: '#2f2c35', patternColor: '#2f2c35', belly: '#ffffff', eye: '#a6d36a', nose: '#f08a9c', earInner: '#6e5363', traits: ['aloof', 'curious'] },
    // ---- 狗 ----
    { id: 'dog-shiba', name: '柴犬', species: 'dog', pattern: 'shiba', ears: 'pointed', tail: 'curl', fur: '#e59a4c', belly: '#fff5e6', earInner: '#c97a35', traits: ['aloof', 'glutton'] },
    { id: 'dog-husky', name: '哈士奇', species: 'dog', pattern: 'husky', ears: 'pointed', tail: 'up', fur: '#6f7783', belly: '#ffffff', eye: '#6cb4ee', earInner: '#c9cdd4', traits: ['playful', 'curious'] },
    { id: 'dog-golden', name: '金毛', species: 'dog', pattern: 'plain', ears: 'floppy', tail: 'up', fur: '#eab86a', earColor: '#d89a45', belly: '#f8dcae', traits: ['clingy', 'glutton'] },
    { id: 'dog-teddy', name: '泰迪', species: 'dog', pattern: 'curly', ears: 'floppy', tail: 'up', fur: '#a86b43', earColor: '#8d5532', belly: '#c88b5f', traits: ['playful', 'clingy'] },
    // ---- 小宠物 ----
    { id: 'hamster', name: '仓鼠', species: 'hamster', fur: '#efbf7f', belly: '#fffaf2', traits: ['glutton', 'sleepy'] },
    { id: 'mouse-gray', name: '小灰鼠', species: 'mouse', fur: '#a9abb6', belly: '#e9e7ee', tailColor: '#f4b0bd', traits: ['glutton', 'timid'] },
    { id: 'rabbit', name: '小白兔', species: 'rabbit', fur: '#fbf8f3', belly: '#ffffff', eye: '#c2385a', traits: ['timid', 'sleepy'] },
    // ---- 人物（换成你的家人：改发型、发色、衣服，或上传照片当头） ----
    { id: 'human-mom', name: '妈妈', species: 'human', skin: '#ffdcc4', hair: '#4a2f27', hairStyle: 'long', shirt: '#ff9fb0', accessory: 'none' },
    { id: 'human-dad', name: '爸爸', species: 'human', skin: '#f6cfae', hair: '#24201f', hairStyle: 'short', shirt: '#7fa8e8', accessory: 'glasses' },
    { id: 'human-girl', name: '女儿', species: 'human', skin: '#ffe2cf', hair: '#5a3a2b', hairStyle: 'pigtails', shirt: '#ffd36e', accessory: 'bow', accent: '#ff6b8a' },
    { id: 'human-boy', name: '儿子', species: 'human', skin: '#ffdcc4', hair: '#2b2220', hairStyle: 'spiky', shirt: '#8fd18a', accessory: 'none' }
  ];

  // 新建角色时，每个物种的默认值
  DP.SPECIES = {
    cat: { label: '猫', base: { pattern: 'tabby', fur: '#f5a65b', patternColor: '#d9772f', patternColor2: '#3b3338', belly: '#fff3e3', eye: '#8db43a' } },
    dog: { label: '狗', base: { pattern: 'plain', ears: 'pointed', tail: 'curl', fur: '#e59a4c', belly: '#fff5e6', earColor: '#d89a45' } },
    hamster: { label: '仓鼠', base: { fur: '#efbf7f', belly: '#fffaf2' } },
    mouse: { label: '老鼠', base: { fur: '#a9abb6', belly: '#e9e7ee', tailColor: '#f4b0bd' } },
    rabbit: { label: '兔子', base: { fur: '#fbf8f3', belly: '#ffffff', eye: '#c2385a' } },
    human: { label: '人', base: { skin: '#ffdcc4', hair: '#3b2a24', hairStyle: 'long', shirt: '#9fc7ff', accessory: 'none', accent: '#ff6b8a' } }
  };

  DP.OPTIONS = {
    pattern: {
      cat: [['solid', '纯色'], ['tabby', '虎斑'], ['points', '重点色（暹罗）'], ['calico', '三花'], ['cow', '奶牛'], ['tuxedo', '燕尾服']],
      dog: [['plain', '纯色'], ['shiba', '柴犬白脸颊'], ['husky', '哈士奇面罩'], ['curly', '卷毛']]
    },
    ears: [['pointed', '立耳'], ['floppy', '垂耳']],
    tail: [['curl', '卷尾'], ['up', '翘尾']],
    hairStyle: [['long', '长发'], ['bob', '短发波波头'], ['pigtails', '双马尾'], ['buns', '丸子头'], ['short', '短发'], ['spiky', '刺猬头'], ['buzz', '寸头'], ['bald', '光头']],
    accessory: [['none', '无'], ['glasses', '眼镜'], ['bow', '蝴蝶结'], ['beard', '胡子']]
  };

  DP.findCharacter = function (id, custom) {
    return (custom || []).find((c) => c.id === id) || DP.PRESETS.find((c) => c.id === id) || null;
  };
})(typeof window !== 'undefined' ? window : globalThis);
