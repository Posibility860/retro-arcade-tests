// Catalog: shop items, 30-tier battle pass, and all shop/ad/loading copy. Prices are placeholders (panel will edit them).
window.CATALOG = (() => {
  // free: [name, type, value]  premium: [name, type, fx]
  const T = [
    [['Title: Newcomer', 'title'], ['Chomper skin: Neon Mac', 'skin', 'neon']],
    [['Banner: You Played', 'banner'], ['Pellet trail: Sparkles', 'trail', 'sparkles']],
    [['+1% XP boost', 'xp', 1], ['Ghost recolor: Golden Thinky', 'ghost', 'thinky_gold']],
    [['Participation badge', 'badge'], ['Death animation: Pixel Confetti', 'death', 'confetti']],
    [['Grey pellet icon', 'icon'], ['Emote: Shimmy', 'emote']],
    [['Title: Still Here', 'title'], ['CRT variant: Amber monitor', 'crt', 'amber']],
    [['Emote: Shrug', 'emote'], ['Chomper skin: Chrome Mac', 'skin', 'chrome']],
    [['Profile frame: Plain Square', 'frame'], ['Pellet trail: Flames', 'trail', 'flames']],
    [['+1% XP boost', 'xp', 1], ['Hat: Top Hat', 'hat', 'top']],
    [['Title: Participant', 'title'], ['Victory dance: Spin', 'victory']],
    [['Loading tips that don\u2019t help', 'tips'], ['Ghost recolor: Icy Gawky', 'ghost', 'gawky_ice']],
    [['Badge: Level 12', 'badge'], ['Death animation: Dramatic Explosion', 'death', 'explosion']],
    [['Wallpaper: Blank', 'wallpaper'], ['CRT variant: Green phosphor', 'crt', 'green']],
    [['Title: Chomp Enthusiast', 'title'], ['Chomper skin: Skeleton Mac', 'skin', 'skeleton']],
    [['+2% XP boost', 'xp', 2], ['Hat: Crown', 'hat', 'crown']],
    [['Sticker: A pellet', 'sticker'], ['Pellet trail: Rainbow', 'trail', 'rainbow']],
    [['Banner: Moderately Proud', 'banner'], ['Maze wall theme: Neon Grid', 'wall', 'grid']],
    [['Badge: Tried Their Best', 'badge'], ['Emote: Slow Clap', 'emote']],
    [['Title: Veteran of Something', 'title'], ['Ghost recolor: Lava Bossy', 'ghost', 'bossy_lava']],
    [['+1% XP boost (the last one, we promise)', 'xp', 1], ['Chomper skin: Disco Mac', 'skin', 'disco']],
    [['Profile frame: Slightly Different Square', 'frame'], ['Death animation: Tiny Rocket', 'death', 'rocket']],
    [['Emote: Mild Applause', 'emote'], ['Victory dance: Pellet Rain', 'victory']],
    [['Badge: Season 1 Participant', 'badge'], ['CRT variant: VHS glitch', 'crt', 'vhs']],
    [['Title: Persistent', 'title'], ['Pellet trail: Stars', 'trail', 'stars']],
    [['Sticker: A smaller pellet', 'sticker'], ['Hat: Sunglasses, like the boss', 'hat', 'shades']],
    [['+0.5% XP boost', 'xp', 0.5], ['Chomper skin: Gold Mac', 'skin', 'gold']],
    [['Banner: Almost There', 'banner'], ['Maze wall theme: Retro Sunset', 'wall', 'sunset']],
    [['Title: Nearly There', 'title'], ['Ghost recolor: Glowing Doze', 'ghost', 'doze_glow']],
    [['Badge: Ask About Premium', 'badge'], ['Death animation: Dramatic Faint', 'death', 'faint']],
    [['Certificate: Thank You for Playing', 'cert'], ['Chomper skin: Cosmic Mac, plus a crown trail', 'skin', 'cosmic']],
  ];
  const pass = T.map((t, i) => ({
    tier: i + 1,
    free: { id: 'f' + (i + 1), name: t[0][0], type: t[0][1], val: t[0][2] || 0, track: 'free', tier: i + 1 },
    prem: { id: 'p' + (i + 1), name: t[1][0], type: t[1][1], fx: t[1][2] || null, track: 'premium', tier: i + 1 },
  }));
  const shop = [
    { id: 'extralife', name: 'Extra Life', effect: '+1 life', price: '$0.99', blurb: '\u201cOne more try. You\u2019ll need it.\u201d' },
    { id: 'lifepack', name: 'Life Pack (3)', effect: '+3 lives', price: '$1.99', was: '$2.97', tag: 'BEST VALUE', blurb: '\u201cSave 33%! Because you\u2019re clearly going to need more.\u201d' },
    { id: 'shield', name: 'Shield', effect: 'Absorbs one ghost touch', price: '$1.99', tag: 'MOST POPULAR', blurb: '\u201cAbsorbs one ghost touch. Does not absorb shame.\u201d' },
    { id: 'speed', name: 'Speed Boost', effect: 'Faster for one maze', price: '$0.99', friends: true, blurb: '\u201cGo faster. Lose faster.\u201d' },
    { id: 'stunguard', name: 'Stun Guard', effect: 'Shorter stuns for one maze', price: '$1.49', blurb: '\u201cTurrets hurt less. Your pride hurts the same.\u201d' },
    { id: 'freeze', name: 'Ghost Freeze', effect: 'All ghosts stop for 3 seconds, once per maze', price: '$2.99', left: 3, blurb: '\u201cGhosts stop for 3 seconds. Use them wisely. You won\u2019t.\u201d' },
    { id: 'antidote', name: 'Antidote', effect: 'Poison fruit does not reverse controls for one maze', price: '$1.49', blurb: '\u201cImmune to purple fruit. Nobody is immune to regret.\u201d' },
    { id: 'radar', name: 'Radar', effect: 'Shows ghost positions for 5 seconds', price: '$2.99', left: 3, blurb: '\u201cSee the ghosts. Still can\u2019t escape them.\u201d' },
    { id: 'skipmaze', name: 'Skip Maze', effect: 'Jumps ahead one maze (cannot skip the boss and does not earn ninths)', price: '$4.99', blurb: '\u201cSkip the hard part. Keep the shame.\u201d' },
    { id: 'removeads', name: 'Remove Ads', effect: 'The ads-free version: no more fake ads', price: '$0.99', blurb: '\u201cNo more ads. Just you and your mistakes.\u201d' },
    { id: 'emote_taunts', name: 'Emote Pack: Taunts', effect: 'Emote set', price: '$1.99', blurb: '\u201cSay it with a face.\u201d' },
    { id: 'emote_cele', name: 'Emote Pack: Celebrations', effect: 'Emote set', price: '$1.99', blurb: '\u201cSay it with a face.\u201d' },
    { id: 'emote_reply', name: 'Ghost-Taunt Reply Pack', effect: 'Lets Mac answer the ghosts', price: '$2.99', blurb: '\u201cSay it with a face.\u201d' },
    { id: 'premiumpass', name: 'Premium Pass', effect: 'Unlocks the paid battle pass track', price: '$9.99', tag: 'MOST POPULAR', blurb: '\u201cUnlock the good stuff. We know you want it.\u201d' },
    { id: 'tierskip', name: 'Tier Skip', effect: 'One battle pass tier', price: '$0.99', blurb: '\u201cSkip ahead. Skip the grind.\u201d' },
    { id: 'tierskip5', name: 'Tier Skip bundle', effect: 'Five tiers', price: '$3.99', blurb: '\u201cSkip ahead. Skip the grind.\u201d' },
    { id: 'premiumplus', name: 'Premium Pass Plus', effect: 'Pass plus 10 tier skips', price: '$19.99', was: '$24.99', blurb: '\u201cUnlock the good stuff. We know you want it.\u201d' },
  ];
  // Starter Pack: the doc lists a blurb but no price; $3.99 is a placeholder.
  const starter = { id: 'starter', name: 'Starter Pack', effect: 'Life Pack, Shield, and Speed Boost', price: '$3.99', was: '$5.97', blurb: '\u201cLife Pack, Shield, and Speed Boost. Today only.\u201d' };
  const lines = {
    closeChain: [
      '\u201cAre you sure you want to close this window? Your chomper will miss out.\u201d',
      '\u201cYour chomper is crying. Are you really sure?\u201d',
      '\u201cLast chance: 50% off a hat. Still want to leave?\u201d',
      '\u201cFinal answer? This offer will never come back.\u201d',
    ],
    popup: [
      'Limited time: your chomper is looking a little weak.',
      'Only 3 left! Your friends already bought these.',
      'You can do this. For $0.99, you can do this more.',
    ],
    sendback: [
      'Game over? It doesn\u2019t have to be.',
      'Back to the start. Unless...',
      'That was rough. We have a product for that.',
    ],
    developer: [
      'Payment not received. Please contact the developer to complete your purchase.',
      'Almost there! The developer is waiting for your message.',
      'Transaction pending. It may take up to forever.',
      'We couldn\u2019t take your money. Please try giving it to a person.',
    ],
    loot: [
      'Opening... opening... You got: Nothing! Rarity: Legendary.',
      'Congratulations! You received: Nothing. It\u2019s very rare.',
      'New item unlocked: an empty box. You\u2019re welcome.',
    ],
    ads: [
      'Chomp Coin: the currency that does nothing. Buy yours today.',
      'One weird trick to dodge ghosts. Ghosts hate it.',
      'Local ghosts in your area want to meet you.',
      'Torturers Credit: borrow lives at 49% APR.',
      'Mac-Pan Mobile: now you can lose on the go.',
      'Are you smarter than a ghost? Probably not. Take the quiz.',
      'Torturers Pro: the same game, for more money.',
    ],
    loading: [
      'Reticulating pellets...', 'Ghosts are doing push-ups...', 'Calculating your disappointment...',
      'Buying more ghosts...', 'Compressing your hopes...', 'Contacting the developer...', 'Loading the next way to lose...',
    ],
  };
  return { pass, shop, starter, lines };
})();
