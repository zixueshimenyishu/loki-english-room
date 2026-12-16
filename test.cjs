const assert=require('node:assert/strict'),{compare}=require('./formal/check.js');
assert(compare("Who's your friend?", "Who is your friend?").matches);
assert(!compare("Hey pig","Hey Pete").matches);
assert.equal(compare("We ___ back.","We will come back.").gaps[0].expected,"will come");
