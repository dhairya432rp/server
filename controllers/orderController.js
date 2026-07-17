const Order = require("../models/Order");
const nodemailer = require("nodemailer");
const User = require("../models/User")
const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
    },
});
exports.getDeliveryPersons = async (req, res) => {
    try {
        const people = await User.find({ role: "DELIVERY" }).select("name email");
        res.json({ success: true, people });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};
exports.assignDelivery = async (req, res) => {
    try {
        const { deliveryPersonId } = req.body;

        const deliveryPerson = await User.findOne({
            _id: deliveryPersonId,
            role: "DELIVERY",
        });
        if (!deliveryPerson) {
            return res.status(400).json({ success: false, message: "Invalid delivery person" });
        }

        const order = await Order.findByIdAndUpdate(
            req.params.id,
            {
                assignedTo: deliveryPerson._id,
                assignedAt: new Date(),
                status: "Assigned",
            },
            { new: true }
        );

        if (!order) {
            return res.status(404).json({ success: false, message: "Order not found" });
        }

        let itemsText = "";
        order.cartItems.forEach((item, i) => {
            itemsText += `${i + 1}. ${item.title} — Qty ${item.quantity}\n`;
        });

        await transporter.sendMail({
            from: process.env.EMAIL_USER,
            to: deliveryPerson.email,
            subject: `New delivery assigned — Order #${order._id.toString().slice(-6).toUpperCase()}`,
            text:
                `Hi ${deliveryPerson.name},\n\n` +
                `You've been assigned a new delivery.\n\n` +
                `Order ID: ${order._id}\n` +
                `Customer: ${order.email}\n\n` +
                `Items:\n${itemsText}\n` +
                `Total: $${order.total}\n\n` +
                `Log in to your delivery dashboard to view full details and update the status.`,
        });

        res.json({ success: true, order });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

exports.getMyDeliveries = async (req, res) => {
    try {
        const orders = await Order.find({ assignedTo: req.user.id }).sort({ assignedAt: -1 });
        res.json({ success: true, orders });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};

// exports.updateDeliveryStatus = async (req, res) => {
//     try {
//         const { status } = req.body;
//         const allowed = ["Out for Delivery", "Delivered"];
//         if (!allowed.includes(status)) {
//             return res.status(400).json({ success: false, message: "Invalid status" });
//         }

//         const order = await Order.findOne({ _id: req.params.id, assignedTo: req.user.id });
//         if (!order) {
//             return res.status(404).json({ success: false, message: "Order not found or not assigned to you" });
//         }

//         order.status = status;
//         await order.save();

//         res.json({ success: true, order });
//     } catch (error) {
//         res.status(500).json({ success: false, message: error.message });
//     }
// };
exports.updateDeliveryStatus = async (req, res) => {
    try {
        const { status, code } = req.body;
        const allowed = ["Out for Delivery", "Delivered"];
        if (!allowed.includes(status)) {
            return res.status(400).json({ success: false, message: "Invalid status" });
        }

        const order = await Order.findOne({
            _id: req.params.id,
            assignedTo: req.user.id,
        }).select("+deliveryCode");

        if (!order) {
            return res.status(404).json({
                success: false,
                message: "Order not found or not assigned to you",
            });
        }

        if (status === "Delivered") {
            if (!code) {
                return res.status(400).json({ success: false, message: "Delivery code required" });
            }
            if (code.trim() !== order.deliveryCode) {
                return res.status(400).json({ success: false, message: "Incorrect delivery code" });
            }
        }

        order.status = status;
        await order.save();

        const result = order.toObject();
        delete result.deliveryCode; // never send it back out, even to the delivery person

        res.json({ success: true, order: result });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};
exports.placeOrder = async (req, res) => {
    try {
        const { email, cartItems, total, deliveryAddress } = req.body;

        if (!email || !cartItems.length) {
            return res.status(400).json({
                success: false,
                message: "Invalid Order",
            });
        }
        if (
            !deliveryAddress ||
            !deliveryAddress.fullAddress ||
            !deliveryAddress.city ||
            !deliveryAddress.pincode ||
            !deliveryAddress.phone
        ) {
            return res.status(400).json({
                success: false,
                message: "Delivery address and phone number are required",
            });
        }
        const deliveryCode = Math.floor(100000 + Math.random() * 900000).toString();
        const order = await Order.create({
            email,
            cartItems,
            total,
            deliveryCode,
            deliveryAddress
        });

        let orderText = `Order ID: ${order._id}\n\n`;

        cartItems.forEach((item, index) => {
            orderText += `${index + 1}. ${item.title}\n`;
            orderText += `Qty : ${item.quantity}\n`;
            orderText += `Size : ${item.selectedSize}\n`;
            orderText += `Color : ${item.selectedColor}\n`;
            orderText += `Price : $${item.price}\n\n`;
        });

        orderText += `Total : $${total}\n\n`;
        orderText += `Delivering to:\n${deliveryAddress.fullAddress}, ${deliveryAddress.city} - ${deliveryAddress.pincode}\n`;
        orderText += `Contact: ${deliveryAddress.phone}\n\n`;
        orderText += `Your delivery verification code: ${deliveryCode}\n`;
        orderText += `Give this code to the delivery person only once you've received your package — not before.`;

        await transporter.sendMail({
            from: process.env.EMAIL_USER,
            to: email,
            subject: "Order Confirmation",
            text: orderText,
        });

        res.status(201).json({
            success: true,
            order,
        });

    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message,
        });
    }
};

// exports.getOrders = async (req, res) => {

//     try {

//         const orders = await Order.find().sort({ createdAt: -1 });

//         res.json({
//             success: true,
//             orders,
//         });

//     } catch (error) {

//         res.status(500).json({
//             success: false,
//             message: error.message,
//         });

//     }

// };
exports.getOrders = async (req, res) => {
    try {
        const orders = await Order.find()
            .populate("assignedTo", "name email")
            .sort({ createdAt: -1 });

        res.json({
            success: true,
            orders,
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: error.message,
        });
    }
};
exports.updateStatus = async (req, res) => {

    try {

        const order = await Order.findByIdAndUpdate(
            req.params.id,
            { status: req.body.status },
            { new: true }
        );

        res.json({
            success: true,
            order,
        });

    } catch (error) {

        res.status(500).json({
            success: false,
            message: error.message,
        });

    }

};
