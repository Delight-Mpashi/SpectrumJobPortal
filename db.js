const mongoose = require("mongoose");

async function connectToDatabase() {
  const mongoUri = process.env.MONGODB_URI || "mongodb+srv://dmpashi:<@1q2w3e4r5t6y>@cluster0.xzvtqi8.mongodb.net/?appName=Cluster0";
  

  // mongodb://127.0.0.1:27017/spectrum-careers


  mongoose.set("strictQuery", true);
  await mongoose.connect(mongoUri);
  console.log("MongoDB connected");
}

module.exports = { connectToDatabase };
