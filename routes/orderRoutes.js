const express = require("express");
const router = express.Router();
const { protect, restrictTo } = require("../middleware/authMiddleware");

const {
  placeOrder,
  getOrders,
  updateStatus,
  getDeliveryPersons,
  assignDelivery,
  getMyDeliveries,
  updateDeliveryStatus,
} = require("../controllers/orderController");

router.post("/", placeOrder);
router.get("/", protect, restrictTo("ADMIN"), getOrders);
router.put("/:id", protect, restrictTo("ADMIN"), updateStatus);

router.get("/delivery-persons", protect, restrictTo("ADMIN"), getDeliveryPersons);
router.put("/:id/assign", protect, restrictTo("ADMIN"), assignDelivery);

router.get("/my-deliveries", protect, restrictTo("DELIVERY"), getMyDeliveries);
router.put("/:id/delivery-status", protect, restrictTo("DELIVERY"), updateDeliveryStatus);

module.exports = router;