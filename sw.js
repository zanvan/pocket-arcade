// Offline cache. build.mjs fills in VERSION, ASSETS and HASHES.
const VERSION = '32afd63efd';
const CACHE = 'pocket-arcade-' + VERSION;
const ASSETS = [
 "./",
 "./app.css",
 "./icons/apple-touch-icon.png",
 "./icons/icon-192.png",
 "./icons/icon-512.png",
 "./icons/maskable-512.png",
 "./index.html",
 "./js/core/cards.js",
 "./js/core/cardtable.js",
 "./js/core/i18n.js",
 "./js/core/mahjongtiles.js",
 "./js/core/match3art.js",
 "./js/core/match3screen.js",
 "./js/core/order.js",
 "./js/core/patience.js",
 "./js/core/ui.js",
 "./js/data/words.js",
 "./js/games/arrows.js",
 "./js/games/backgammon.js",
 "./js/games/billiard.js",
 "./js/games/blockblast.js",
 "./js/games/blockfill.js",
 "./js/games/brain-puzzles.js",
 "./js/games/brain.js",
 "./js/games/bubbles.js",
 "./js/games/candyswap.js",
 "./js/games/carjam.js",
 "./js/games/checkers.js",
 "./js/games/chess.js",
 "./js/games/dotsu.js",
 "./js/games/doubleup.js",
 "./js/games/flow.js",
 "./js/games/freecell.js",
 "./js/games/hearts.js",
 "./js/games/jewelcastle.js",
 "./js/games/jigsaw-pictures.js",
 "./js/games/jigsaw.js",
 "./js/games/mahjong-connect.js",
 "./js/games/mahjong-pairs.js",
 "./js/games/mahjong-threes.js",
 "./js/games/mahjong.js",
 "./js/games/solitaire.js",
 "./js/games/sudoku.js",
 "./js/games/tetris.js",
 "./js/games/watersort.js",
 "./js/games/wordle.js",
 "./js/i18n/he/arrows.js",
 "./js/i18n/he/backgammon.js",
 "./js/i18n/he/billiard.js",
 "./js/i18n/he/blockblast.js",
 "./js/i18n/he/blockfill.js",
 "./js/i18n/he/brain.js",
 "./js/i18n/he/bubbles.js",
 "./js/i18n/he/carjam.js",
 "./js/i18n/he/checkers.js",
 "./js/i18n/he/chess.js",
 "./js/i18n/he/core.js",
 "./js/i18n/he/dotsu.js",
 "./js/i18n/he/doubleup.js",
 "./js/i18n/he/flow.js",
 "./js/i18n/he/freecell.js",
 "./js/i18n/he/hearts.js",
 "./js/i18n/he/jigsaw.js",
 "./js/i18n/he/mahjong.js",
 "./js/i18n/he/match3.js",
 "./js/i18n/he/solitaire.js",
 "./js/i18n/he/sudoku.js",
 "./js/i18n/he/tetris.js",
 "./js/i18n/he/watersort.js",
 "./js/i18n/he/wordle.js",
 "./js/logic/arrows.js",
 "./js/logic/backgammon.js",
 "./js/logic/billiard.js",
 "./js/logic/blockblast.js",
 "./js/logic/blockfill.js",
 "./js/logic/bubbles.js",
 "./js/logic/cards.js",
 "./js/logic/carjam.js",
 "./js/logic/checkers.js",
 "./js/logic/chess.js",
 "./js/logic/dotsu.js",
 "./js/logic/doubleup.js",
 "./js/logic/flow.js",
 "./js/logic/freecell.js",
 "./js/logic/hearts.js",
 "./js/logic/jigsaw.js",
 "./js/logic/mahjong-connect.js",
 "./js/logic/mahjong-threes.js",
 "./js/logic/mahjong.js",
 "./js/logic/match3.js",
 "./js/logic/rng.js",
 "./js/logic/search.js",
 "./js/logic/solitaire.js",
 "./js/logic/sudoku.js",
 "./js/logic/tetris.js",
 "./js/logic/watersort.js",
 "./js/logic/wordle.js",
 "./js/main.js",
 "./manifest.webmanifest"
];
const HASHES = {
 "./": "79dd2e181fd5c0b49e543327353f9faf3df499e560762bfa07f4a93d9cd212a9",
 "./app.css": "058579db3d2ff3cc8199fc5fc8fb37517516c8c9e5ddc1af466235fdc1213b6f",
 "./icons/apple-touch-icon.png": "35f15b0b8ae933d8b2e1c2b43b9024c5659718cb576e79b68f7dce04b064ddb9",
 "./icons/icon-192.png": "976bd87c9f87e191ed966eb24940aad452b0a429e5f8f6340e3433747ed40449",
 "./icons/icon-512.png": "3fc5949c6c9a6e9b62b31e1d5f7879cf4b83b5c5006f61094dadc2dbb844644e",
 "./icons/maskable-512.png": "5fa233f84bbe768801593336bf01f0e1153bd598ceb339b5f3a189ab0ee788cd",
 "./index.html": "79dd2e181fd5c0b49e543327353f9faf3df499e560762bfa07f4a93d9cd212a9",
 "./js/core/cards.js": "92e11187ff0800eb2722193de862ac7878f9f428cdcae039279cf6097a59ec2d",
 "./js/core/cardtable.js": "75cc298241e3c75ef211ab346c8d4a266f08393ad6d039a6745535bcff4cbc48",
 "./js/core/i18n.js": "b9da3f8a0df11443c39da60f442e087cfa84e5728dd802e38066c7456b6b3fd1",
 "./js/core/mahjongtiles.js": "a69f96332428279a0f510304a8a644e74837ff099daf830417d764236f534709",
 "./js/core/match3art.js": "594bc0a2402fe4a036f9f8b24bbf1fbcecc79feb3a5489870b145e9cb1b2550a",
 "./js/core/match3screen.js": "ca11e2782d5822d5b8e1f417ff470fc3d6b627e3c9b7254e5044085226e7abe6",
 "./js/core/order.js": "6980691fa31c13c22f0f8ea946a503bba12d5b02096518c2ad6c75f26e409c91",
 "./js/core/patience.js": "bdb490a5cb0493fae075ebf5cec85822aad0c5ed6564e460b58ecf4ad74b67a4",
 "./js/core/ui.js": "76b37b7d55dcdf35b736c25ed5a19e5d81a0eb7fd15674759e3da4b56190a346",
 "./js/data/words.js": "fc51d983ec8f69f2d78a3d6bcf8551850085ef045f88712fc2c8a35a763a7f88",
 "./js/games/arrows.js": "b41b3b1d0f868ec4bb427c7f2c71e16da8e3ea2c311ae850987dbcc743d98f2a",
 "./js/games/backgammon.js": "4af977faf637a99d262196caa0db6633d252caa962e2a5718508b39b8ef3340e",
 "./js/games/billiard.js": "210d78b7864d1b2491cc4e86722ab9711f1069d33f28214cb9bd0de9358e9702",
 "./js/games/blockblast.js": "8ecd5f04c9136acab4cb3600f2f2b36ae02829031021cec8a99612b244415bb6",
 "./js/games/blockfill.js": "ea46fa813b0265e4cf4dde738fa9fda7906e4a605892ba14c6aa2d1676845e5b",
 "./js/games/brain-puzzles.js": "8b2b6d527f4680980b86325d79c6367ec9471bba221e0e0304cf8a5900abbff5",
 "./js/games/brain.js": "b61b3648d4accd3c41a524d2baa28eacf4430f0c3f3223f491ec0d7471a5c04e",
 "./js/games/bubbles.js": "afa932cea39f6dda625a06593d765e71d49faa936681549dc3d5037548fdce93",
 "./js/games/candyswap.js": "afbfe569af60212edf34e70728a9600dee6d172f4712e01efa3c1db5329b6cfe",
 "./js/games/carjam.js": "d61a926a23332e25e625b7a8e2cd58407d80f50774d52f35088692316d94d38e",
 "./js/games/checkers.js": "b7dc64ef1f13e0210fb8da90180a1e84ae792dca734c1576a1740a38e269044c",
 "./js/games/chess.js": "241a5e358dd1afd658d06cbf96418d48ecd382ca25115ea79d0260d7bd589c01",
 "./js/games/dotsu.js": "8e8943cfe06cfaeacae997b60a13771b3bee68121dee9af22ccbebaf8b6bfec7",
 "./js/games/doubleup.js": "26f838eb959d186b5f2b6d3b9c906e994bfb6e3def87a006591a8428b6e6797c",
 "./js/games/flow.js": "a617f961efb54ab8bd010521b7060a638f53227fa3866432a560c801aa693737",
 "./js/games/freecell.js": "6dfa8ce8c453603ae2dbc83aaf235c53a981996aabd9734aa8c9f0b10ab6a0f4",
 "./js/games/hearts.js": "3f87670dd6c5ee215708666b1fcb40ac717a36ce3fadc4a7ab24f76d68c9a997",
 "./js/games/jewelcastle.js": "c60b0089b22cf9cedcfcd0fae55d040a5ac9b463fabc083d26278f5892c7dcbd",
 "./js/games/jigsaw-pictures.js": "35681a0567497108a6924149de8391e05c5b05c0bea9d8944cfc50979724957a",
 "./js/games/jigsaw.js": "a70cab643b358ef72bd47f242fe7321d571519cbb2fe96e3dc86fd5f26019c3b",
 "./js/games/mahjong-connect.js": "4e10d4e2ddaaad3dfebaadd4ab1afbad4a48356e4dd0a8610742e62bca799aed",
 "./js/games/mahjong-pairs.js": "7d7d52a027c4b1c73956c7d9be44ab0ba456a090c84c1e7a893c249bb2821009",
 "./js/games/mahjong-threes.js": "610e322e11cec9dcf8747e77fa78444a4c5fa58ffad9a6916daf3a94d648d678",
 "./js/games/mahjong.js": "a1c957c01dc608019b19bb65fb583668ef7056b2184b77cd6a5ee1a8ca0253bf",
 "./js/games/solitaire.js": "de3f4360688c4fecb7322e10caf17756b3e00a11c809fd72edd9b026f25ffa14",
 "./js/games/sudoku.js": "ac1cec6458cc7eaa7f2e16013e5e9b8630e220c329c8eb30f76dc7d859012e1b",
 "./js/games/tetris.js": "7ef44e83b37ea4b62bb9d067c7911c4a85e97eaca3389f91854aed234a99a948",
 "./js/games/watersort.js": "40d9d02ddbd06c10f43157828eaee1be2da39ed646fe8bf0b37ad47b32be91eb",
 "./js/games/wordle.js": "acc7cfa6a9792b83a214bacded4a75cc9eb98170a5fca501c2cbdfbec662fa51",
 "./js/i18n/he/arrows.js": "bdabf346fb46cd20d973363b92c1cb3a76c0cb776506e49a03d15126af7f55ae",
 "./js/i18n/he/backgammon.js": "ff7114f543ad556edcb20b3a28b276410c921287886f754ab3f47fb912c0e7fe",
 "./js/i18n/he/billiard.js": "5c9e5794e18e17c839e9dc5188db820015761671a7273c109f80700fa44f33b3",
 "./js/i18n/he/blockblast.js": "a44ed8c8c379613603833b93a648e151bbb57a58c9ab65042b59119ffe8ac58d",
 "./js/i18n/he/blockfill.js": "739f2427176df34fcf571944e60f13a2ea45a4e7242273aca87e3506c2c91098",
 "./js/i18n/he/brain.js": "d4a94b3c1ae60dc3f25b1ee5c61b28130d71134af0e992e233edd5c2f2dd88d5",
 "./js/i18n/he/bubbles.js": "34f8cfc4418d965288d7dfc7316326f8642e5775a19e472049d808c98aa30e5b",
 "./js/i18n/he/carjam.js": "71f4e82b5e7c5af01741bf21429d324a6080b2d7c4b042406cdece7aef293c10",
 "./js/i18n/he/checkers.js": "26ef03c7b177d5dc8b1f40b49096c8a6a89fd5c502c06207bac12016fe39dae3",
 "./js/i18n/he/chess.js": "d449e7b523edc8875fd20b87d76772f1a3705038687532a0d44adf01ede4c679",
 "./js/i18n/he/core.js": "e16b0ae6245b895ac60cf3ab83604e37ad582c679583ebcc97ef5c986d8d8659",
 "./js/i18n/he/dotsu.js": "1faf5a343dc09d94bd9db887c75f9cbd02bbd80d166ad6733a83e1eb272428db",
 "./js/i18n/he/doubleup.js": "56ff73491d000661a633ee6c8afff3fcd91ba1bdab55d1e6289dfb1ab545def7",
 "./js/i18n/he/flow.js": "77693cab49b1f3d733146a24166dcb4336ea6e1ae76524094498d3dd41fc69a8",
 "./js/i18n/he/freecell.js": "2b6a7011a7605ddf7f9009d0e04c1556e885eb2444386c911293cbd4c60b8943",
 "./js/i18n/he/hearts.js": "076875bd3e7253c7c0e8ffc65c80d67bef9a7ba66cf40613ae01d0fc3f3a84af",
 "./js/i18n/he/jigsaw.js": "b00d92cfae6ba7ec770e6a39f9ea771def1ddd9e41179b32c43374af0406dd39",
 "./js/i18n/he/mahjong.js": "0fe6de2bb7c438f6495edaad74e51dc02b7713d941b0d6112291ea016ddd512e",
 "./js/i18n/he/match3.js": "bafebeee1ff216e52358f324e66af7c1edf595c5535853cebcfbda634800b2f4",
 "./js/i18n/he/solitaire.js": "c56bba40fd0991150405b8f4eef115f428fc1681c966b3aa8ecbf0efa2e01a49",
 "./js/i18n/he/sudoku.js": "38ef306fbcfe59fd56eca72810f21475b1ff3d2027b8cce242a5093aba3ef7ee",
 "./js/i18n/he/tetris.js": "25761ccac8409179279129cdce82918d96e5a63a92ff3dd76e10dc9d8d626fba",
 "./js/i18n/he/watersort.js": "2169e6596e146b6fe2591dc970b77014f71781e4c391c706263b00d70b95f8b1",
 "./js/i18n/he/wordle.js": "e20439ac1cdf66dc00fa445bc3feada191b2ac72fb2bde2ec810c87e6f1f8c00",
 "./js/logic/arrows.js": "5983390d7f4f9dd4c477889bba13cf6ba665a9b1476104a9bb6dd9d608ae751f",
 "./js/logic/backgammon.js": "a443a832a572256420c6546df3d04b37615e7e15de051aa46482b94afd153172",
 "./js/logic/billiard.js": "a6818618df8197baad8a3e31e74b3fe7ab72732b3b60c400b920ef3c2cbd1ce5",
 "./js/logic/blockblast.js": "bc3e47b34a704cc7914566b734165bf49971d1d68280c3200bb971205583112b",
 "./js/logic/blockfill.js": "b875ba012904182f4b627dcdb8332566e7f852afbfa1c6bc1d7fa557222c432d",
 "./js/logic/bubbles.js": "8c0797e04a90e8af0e2a67262220fe8d5d43ee211f0dafc74d3b96557ed4b833",
 "./js/logic/cards.js": "70d0ee69cfdd003a3d20a47a708299ab356bff354f251618dcd66529c0f70ff4",
 "./js/logic/carjam.js": "1f5ebe4a309b03ae58563063de36f0f5e7bb453fb5c84c7aeace233d094cf7a5",
 "./js/logic/checkers.js": "5dd0c81a94dab0c5634bba24a4f0c239e3c04014675f829102636a22d9d18102",
 "./js/logic/chess.js": "9fec22f8257198d58e93ba00754711c0c569d6883ff606292c0c209e82beb426",
 "./js/logic/dotsu.js": "45dc7dd218cfc24c9dcb33a6315f3223fecf74c3f3242ed2d9f4b266ce57e43f",
 "./js/logic/doubleup.js": "8dc656ad08a0e0ab1e1eec274d33552a55a6bc18b20a198af20edb3cf77162d8",
 "./js/logic/flow.js": "a3151ab74276a4bf7832dfe2d4f2928c71edfb8a8c2db2be954caa9ae3c5d050",
 "./js/logic/freecell.js": "21f6b72f4f2754efa77d157a1a855b2756d47098ea0ef1bfbc1860e79ce92196",
 "./js/logic/hearts.js": "7c6c5f7f52ece732b21085a464b03f541728afba731372ccac45b297a105e90d",
 "./js/logic/jigsaw.js": "a882e5afffc2802c17f9ce11a2730811e28749577bc1e744db0ab591e47b67ed",
 "./js/logic/mahjong-connect.js": "f0b9ffebbabbba6721358128d3ecf04cbf5e008c0b1ad1e86b7b356100a4388d",
 "./js/logic/mahjong-threes.js": "3c71d77976585a4ced63f92508645a3ad136020366c0676c8e29b508c500258f",
 "./js/logic/mahjong.js": "17fcb1c777c3ae58bf52dc2b4ab5d97fbae6e85490fa6df332459aa11723468b",
 "./js/logic/match3.js": "bdae2fffcfe43b806feed8fc650a6dfcff3e62d2b40cfe1e52980747f00c9d64",
 "./js/logic/rng.js": "14698bc2406deadc4f9f5f8a909ccdaf82e46537c7ca14d32ed4a3b3de0c7984",
 "./js/logic/search.js": "46498c915caa0562fda1d89097d3f702fe2ed81586ac48261a0c7843a22c98fa",
 "./js/logic/solitaire.js": "1fd7255b861381bf53aa13a50b5261e1f479d81200d0923e8ef53726eb4e8b3a",
 "./js/logic/sudoku.js": "1de7c7ceb0acd37faaff8203aff431d57ae769ab40eca64d8036f490519c3e5d",
 "./js/logic/tetris.js": "fdd71b8818d221e2c04f7fd6d1addb1031bd25b5a4e47993d41b4e9cb3e09273",
 "./js/logic/watersort.js": "1cbd01f9db69f0a296fd4e723545ed1de462efc746ef9e8738fc4f8465842f2f",
 "./js/logic/wordle.js": "8d15910b14a21925ad317fa2df1a15adb7e8a251cb26ba20a0cbbda0a91d770b",
 "./js/main.js": "1b8853abbb690718e9fd31a98f5a4e23da9f33f2e36f0ad6c734cd0f7a603414",
 "./manifest.webmanifest": "b937fc7c661f0e940269e3e1ad0a0827991d3eec778a018db94acadddeda3e16"
}; // file -> SHA-256 of the copy this version was built with

async function sha256(res) {
  const buf = await crypto.subtle.digest('SHA-256', await res.arrayBuffer());
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

// Every file is fetched with this version in its query string. A browser or CDN cache has
// never seen that address, so right after a deploy it cannot hand back an old copy, and the
// update installs on the first try. Each file must still match its build-time hash: if one
// doesn't, the install fails, the old version keeps running, and the next check tries again.
async function install() {
  const cache = await caches.open(CACHE);
  try {
    await Promise.all(ASSETS.map(async (url) => {
      const res = await fetch(new Request(url + '?v=' + VERSION, { cache: 'reload' }));
      if (!res.ok) throw new Error(res.status + ' for ' + url);
      // An old phone without hashing still gets its offline copy.
      if (self.crypto?.subtle && (await sha256(res.clone())) !== HASHES[url]) throw new Error('stale copy of ' + url);
      await cache.put(url, res);
    }));
  } catch (err) {
    await caches.delete(CACHE);
    throw err;
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(install().then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('pocket-arcade-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  if (req.mode === 'navigate') {
    event.respondWith(caches.match('./index.html', { cacheName: CACHE }).then((r) => r || fetch(req)));
    return;
  }
  event.respondWith(
    caches.match(req, { ignoreSearch: true, cacheName: CACHE }).then((r) => r || fetch(req))
  );
});
