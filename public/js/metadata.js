/* metadata.js - read tags from File or URL using jsmediatags */
(function(){
  function extractCommonTags(tags){
    if (!tags) return {};
    const res = {};
    // common fields
    if (tags.title) res.title = tags.title;
    if (tags.artist) res.artist = tags.artist;
    if (tags.album) res.album = tags.album;
    if (tags.track) res.track = tags.track;

    // try to detect contributing artists in different frames
    // jsmediatags will expose some frames under tags.
    // Common additional fields: 'performer', 'conductor', 'composer', 'originalartist'
    const keys = ['performer','conductor','composer','originalartist','albumartist','artists','performers','contributingartist'];
    for (const k of keys) {
      if (tags[k]) { res.contributing = tags[k]; break; }
    }

    // some files put contributors in TXXX or user-defined frames; jsmediatags returns raw frames under tags.
    // try to scan for any value that looks like an artist list
    for (const k of Object.keys(tags)){
      if (typeof tags[k] === 'string' && /contrib/i.test(k)) { res.contributing = tags[k]; break; }
      if (k.toLowerCase().includes('contrib') || k.toLowerCase().includes('perform')) {
        if (tags[k]) { res.contributing = tags[k]; break; }
      }
    }

    return res;
  }

  function readTagsFromFile(file){
    return new Promise((resolve, reject) => {
      if (typeof window.jsmediatags === 'undefined') return resolve(null);
      try {
        window.jsmediatags.read(file, {
          onSuccess: function(tag){
            const t = extractCommonTags(tag.tags || {});
            resolve(t);
          },
          onError: function(err){
            resolve(null);
          }
        });
      } catch(e){ resolve(null); }
    });
  }

  function readTagsFromUrl(url){
    return new Promise((resolve, reject) => {
      if (typeof window.jsmediatags === 'undefined') return resolve(null);
      try {
        window.jsmediatags.read(url, {
          onSuccess: function(tag){
            const t = extractCommonTags(tag.tags || {});
            resolve(t);
          },
          onError: function(err){
            resolve(null);
          }
        });
      } catch(e){ resolve(null); }
    });
  }

  window.readAudioTagsFromFile = readTagsFromFile;
  window.readAudioTagsFromUrl = readTagsFromUrl;
})();