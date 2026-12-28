require('dotenv').config();
const mongoose = require('mongoose');

mongoose.connect(process.env.MONGODB_URI).then(async () => {
  const email = (process.argv[2] || '').toLowerCase();
  const result = await mongoose.connection.db
    .collection('users')
    .updateOne({ email }, { $set: { isAdmin: true } });
  console.log(result.matchedCount ? 'Admin ban gaya: ' + email : 'Yeh email nahi mila');
  await mongoose.disconnect();
});