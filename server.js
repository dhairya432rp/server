// const express = require("express");
// const cors = require("cors");
// const nodemailer = require("nodemailer");
// require("dotenv").config();

// const app = express();

// app.use(cors());
// app.use(express.json());

// // ✅ EMAIL SETUP
// const transporter = nodemailer.createTransport({
//   service: "gmail",
//   auth: {
//     user: process.env.EMAIL_USER,
//     pass: process.env.EMAIL_PASS,
//   },
// });

// // ✅ TEST ROUTE
// app.get("/", (req, res) => {
//   res.send("Backend is working 🚀");
// });

// // ✅ ORDER API
// app.post("/api/order", async (req, res) => {
//   try {
//     console.log("BODY RECEIVED:", req.body);

//     // ⭐ FIX: Extract 'email' from req.body alongside cartItems and total
//     // const email = req.body.email; 
//     // const cartItems = req.body.cartItems || [];
//     // const total = req.body.total || 0;
//     const { email, cartItems, total } = req.body;

//     // ❌ SAFE CHECK
//     // Make sure email exists, otherwise Nodemailer won't know where to send it
//     if (!email) {
//       return res.status(400).json({
//         success: false,
//         message: "Email is required from the frontend cookie",
//       });
//     }

//     if (!Array.isArray(cartItems) || cartItems.length === 0) {
//       return res.status(400).json({
//         success: false,
//         message: "Cart is empty or invalid",
//       });
//     }

//     let orderText = "🛍️ NEW ORDER RECEIVED\n\n";
//     orderText += `Customer Email: ${email}\n\n`; // Added for clarity in the email body

//     cartItems.forEach((item, i) => {
//       orderText +=
//         `${i + 1}. ${item.title || "No Title"}\n` +
//         `Size: ${item.selectedSize || "-"}\n` +
//         `Color: ${item.selectedColor || "-"}\n` +
//         `Qty: ${item.quantity || 1}\n` +
//         `Price: ${item.price || "-"}\n\n`;
//     });

//     orderText += `TOTAL: $${total}\n`;

//     console.log(`Sending email to ${email}...`);

//     await transporter.sendMail({
//       from: process.env.EMAIL_USER,
//       to: email, // ✅ This will now work because 'email' is defined above
//       subject: "🛍️ New Order Received",
//       text: orderText,
//     });

//     console.log("Email sent successfully");

//     res.json({ success: true });
//   } catch (err) {
//     console.log("🔥 BACKEND ERROR:", err);
//     res.status(500).json({
//       success: false,
//       error: err.message,
//     });
//   }
// });

// app.listen(5000, () => {
//   console.log("Server running on http://localhost:5000");
// });



const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const nodemailer = require("nodemailer");
require("dotenv").config();
const Order = require("./models/Order")

const app = express();

// ✅ MIDDLEWARE
app.use(cors());
app.use(express.json());
app.use("/api/order", require("./routes/orderRoutes"));
// ✅ MONGODB CONNECTION
mongoose.connect(process.env.MONGO_URI)
  .then(() => console.log("MDB Connection: MongoDB Connected ✅"))
  .catch(err => console.log("MDB Connection Error:", err));

// ✅ NODEMAILER SETUP
const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASS,
  },
});

// ✅ ROUTES
app.use("/api/auth", require("./routes/auth"));

// Health check route
app.get("/", (req, res) => {
  res.send("Backend is running smoothly 🚀");
});

// ✅ ORDER & EMAIL API
// app.post("/api/order", async (req, res) => {
//   try {
//     console.log("BODY RECEIVED:", req.body);

//     const { email, cartItems, total } = req.body;

//     // Validation
//     if (!email) {
//       return res.status(400).json({
//         success: false,
//         message: "Email is required (check if cookie exists on frontend)",
//       });
//     }

//     if (!Array.isArray(cartItems) || cartItems.length === 0) {
//       return res.status(400).json({
//         success: false,
//         message: "Cart is empty or invalid",
//       });
//     }

//     // Build Email Text
//     let orderText = "🛍️ NEW ORDER RECEIVED\n\n";
//     orderText += `Customer Email: ${email}\n`;
//     orderText += "--------------------------\n\n";

//     cartItems.forEach((item, i) => {
//       orderText +=
//         `${i + 1}. ${item.title || "No Title"}\n` +
//         `Size: ${item.selectedSize || "-"}\n` +
//         `Color: ${item.selectedColor || "-"}\n` +
//         `Qty: ${item.quantity || 1}\n` +
//         `Price: ${item.price || "-"}\n\n`;
//     });

//     orderText += `TOTAL AMOUNT: $${total}\n`;

//     console.log(`Attempting to send email to ${email}...`);

//     // Send Email
//     await transporter.sendMail({
//       from: process.env.EMAIL_USER,
//       to: email, 
//       subject: "🛍️ Your Order Confirmation",
//       text: orderText,
//     });

//     console.log("Email sent successfully to:", email);
//     res.json({ success: true });

//   } catch (err) {
//     console.log("🔥 ORDER API ERROR:", err);
//     res.status(500).json({
//       success: false,
//       error: err.message,
//     });
//   }
// });
app.post("/api/order", async (req, res) => {
  try {
    const { email, cartItems, total } = req.body;

    if (!email) {
      return res.status(400).json({
        success: false,
        message: "Email is required",
      });
    }

    if (!Array.isArray(cartItems) || cartItems.length === 0) {
      return res.status(400).json({
        success: false,
        message: "Cart is empty",
      });
    }
    const cleanedCartItems = cartItems.map((item) => ({
  ...item,
  price: Number(String(item.price).replace(/[^0-9.-]+/g, "")),
  quantity: Number(item.quantity) || 1,
}));

const cleanedTotal = Number(String(total).replace(/[^0-9.-]+/g, ""));

if (cleanedCartItems.some((item) => Number.isNaN(item.price))) {
  return res.status(400).json({
    success: false,
    message: "One or more items has an invalid price",
  });
}


    // Save order in MongoDB
    const order = new Order({
      email,
      cartItems,
      total,
    });

    await order.save();

    // Build Email
    let orderText = `🛍️ Order ID: ${order._id}\n\n`;
    orderText += `Customer Email: ${email}\n\n`;

    cartItems.forEach((item, i) => {
      orderText +=
        `${i + 1}. ${item.title}\n` +
        `Size: ${item.selectedSize}\n` +
        `Color: ${item.selectedColor}\n` +
        `Qty: ${item.quantity}\n` +
        `Price: $${item.price}\n\n`;
    });

    orderText += `Total: $${total}`;

    await transporter.sendMail({
      from: process.env.EMAIL_USER,
      to: email,
      subject: "🛍️ Your Order Confirmation",
      text: orderText,
    });

    res.json({
      success: true,
      message: "Order placed successfully",
      order,
    });
  } catch (err) {
    console.error(err);

    res.status(500).json({
      success: false,
      error: err.message,
    });
  }
});
app.get("/api/orders", async (req, res) => {
  try {
    const orders = await Order.find().sort({ createdAt: -1 });

    res.json({
      success: true,
      orders,
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err.message,
    });
  }
});
app.get("/api/orders/:id", async (req, res) => {
  try {
    const order = await Order.findById(req.params.id);

    if (!order) {
      return res.status(404).json({
        success: false,
        message: "Order not found",
      });
    }

    res.json({
      success: true,
      order,
    });
  } catch (err) {
    res.status(500).json({
      success: false,
      error: err.message,
    });
  }
});

// ✅ SERVER START
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});