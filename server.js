require("dotenv").config();
const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
const { ObjectId } = require("mongodb");
const { MongoClient, ServerApiVersion } = require("mongodb");

const app = express();
const port = process.env.PORT || 5000;

// Middlewares
app.use(cors());
app.use(express.json());

// const { MongoClient, ServerApiVersion } = require('mongodb');
const uri = `mongodb+srv://${process.env.DB_USER}:${process.env.DB_PASS}@cluster0.zmtgsgq.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0`;

// Create a MongoClient with a MongoClientOptions object to set the Stable API version
const client = new MongoClient(uri, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  },
});

async function run() {
  try {
    // Connect the client to the server	(optional starting in v4.7)
    // await client.connect();

    const hstuUserCollection = client.db("hstuFileNest").collection("users");
    const collection = client.db("hstuFileNest").collection("subjects");

    // app.use((req, res, next) => {
    //   console.log("HEADERS:", req.headers);
    //   console.log("BODY RAW (before parsing):", req.body);
    //   next();
    // });

    // POST /register endpoint
    app.post("/register", async (req, res) => {
      const { name, email, password, role } = req.body;
      console.log(email);

      if (!name || !email || !password || !role) {
        return res.status(400).json({ message: "All fields are required." });
      }

      // Check for duplicate email
      const existingUser = await hstuUserCollection.findOne({ email: email });
      if (existingUser) {
        // console.log(existingUser.email);
        return res.status(409).json({ message: "Email already registered." });
      }

      // Simulate saving to DB
      const newUser = { name, email, password, role };
      await hstuUserCollection.insertOne(newUser);

      return res.status(201).json({ message: "User registered successfully." });
    });

    // POST login
    app.post("/login", async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ message: "Email and password are required." });
  }

  try {
    // Find user by email
    const user = await hstuUserCollection.findOne({ email });

    if (!user) {
      return res.status(401).json({ message: "Invalid email or password." });
    }

    // Simple password match (no hashing yet)
    if (user.password !== password) {
      return res.status(401).json({ message: "Invalid email or password." });
    }

    // Optionally: return user info or token
    return res.status(200).json({ message: "Login successful", name: user.name, role: user.role });
  } catch (err) {
    console.error("Login error:", err);
    return res.status(500).json({ message: "Internal server error" });
  }
});

app.get("/test-subjects", async (req, res) => {
  const data = await collection.find().toArray();
  res.json(data);
});

// Return all subject data
// app.get("/files", async (req, res) => {
//   try {
//     const files = await collection.find().toArray();
//     res.json(files);
//   } catch (err) {
//     console.error(err);
//     res.status(500).json({ message: "Error fetching files" });
//   }
// });

// Return only approved subject data
app.get("/files", async (req, res) => {
  try {
    const files = await collection.find({ status: "approved" }).toArray();
    res.json(files);
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Error fetching files" });
  }
});


// POST /api/upload
app.post('/api/upload', async (req, res) => {
  try {
    const {
      university,
      faculty,
      department,
      subjectCode,
      subjectName,
      uploaderName,
      uploaderEmail,
      studentId,
      fileUrl,
      status // 'pending' or 'approved'
    } = req.body;

    // Simple validation
    if (!university || !faculty || !department || !subjectCode || !subjectName ||
        !uploaderName || !uploaderEmail || !studentId || !fileUrl || !status) {
      return res.status(400).json({ message: 'All fields are required' });
    }

    const uploadDate = new Date().toISOString(); // Add current time from server

    const newUpload = {
      university,
      faculty,
      department,
      subjectCode,
      subjectName,
      uploaderName,
      uploaderEmail,
      studentId,
      fileUrl,
      status,
      uploadDate
    };

    await collection.insertOne(newUpload);
    return res.status(201).json({ message: 'Upload successful', data: newUpload });

  } catch (error) {
    console.error('Upload failed:', error);
    res.status(500).json({ message: 'Server error while uploading' });
  }
});

// Return all files uploaded by a specific user
app.get("/files-by-user", async (req, res) => {
  const userEmail = req.query.email;

  if (!userEmail) {
    return res.status(400).json({ message: "Email is required" });
  }

  try {
    const files = await collection.find({ uploaderEmail: userEmail }).toArray();
    res.json(files);
  } catch (err) {
    console.error("Error fetching user files:", err);
    res.status(500).json({ message: "Failed to fetch user files" });
  }
});

// Delete file by ID
app.delete("/delete-file/:id", async (req, res) => {
  const { id } = req.params;
  try {
    const result = await collection.deleteOne({ _id: new ObjectId(id) });
    if (result.deletedCount === 1) {
      res.status(200).json({ message: "File deleted" });
    } else {
      res.status(404).json({ message: "File not found" });
    }
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: "Error deleting file" });
  }
});

// for admin

// GET /pending-files
app.get("/pending-files", async (req, res) => {
  try {
    const files = await collection.find({ status: "pending" }).toArray();
    res.json(files);
  } catch (err) {
    console.error("Error fetching pending files:", err);
    res.status(500).json({ message: "Server error while fetching pending files" });
  }
});

// POST /update-status
app.post("/update-status", async (req, res) => {
  try {
    const { id, status } = req.body;

    if (!id || !status) {
      return res.status(400).json({ message: "Missing id or status" });
    }

    const result = await collection.updateOne(
      // { _id: new ObjectId(id) },
      { $set: { status: status } }
    );

    if (result.modifiedCount > 0) {
      res.status(200).json({ message: "Status updated successfully" });
    } else {
      res.status(404).json({ message: "File not found" });
    }
  } catch (err) {
    console.error("Error updating status:", err);
    res.status(500).json({ message: "Server error while updating status" });
  }
});

// backend/routes/dropdowns.js
// app.get("/dropdowns", async (req, res) => {
//   try {
//     const faculties = await collection.distinct("faculty");
//     const departments = await collection.distinct("department");
//     console.log(faculties);

//     const subjectsRaw = await collection.find({
//       subjectCode: { $exists: true },
//       subjectName: { $exists: true }
//     }).toArray();

//     const subjects = subjectsRaw.map(s => ({
//       code: s.subjectCode || "",
//       name: s.subjectName || ""
//     }));

//     console.log("Faculties:", faculties);
//     console.log("Departments:", departments);
//     console.log("Subjects:", subjects);

//     res.json({
//       faculties,
//       departments,
//       subjects
//     });
//   } catch (err) {
//     console.error("Dropdowns API error:", err);
//     res.status(500).json({ message: "Failed to fetch dropdowns" });
//   }
// });

    // Send a ping to confirm a successful connection
    // await client.db("admin").command({ ping: 1 });
    // console.log(
    //   "Pinged your deployment. You successfully connected to MongoDB!"
    // );
  } finally {
    // Ensures that the client will close when you finish/error
    // await client.close();
  }
}
run().catch(console.dir);

app.get("/", (req, res) => {
  res.send("Server is running...");
});

app.listen(port, () => {
  console.log(`Server running on port ${port}`);
});
