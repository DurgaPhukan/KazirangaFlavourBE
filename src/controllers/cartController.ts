import type { FastifyRequest, FastifyReply } from 'fastify';
import { Cart, Product } from '../models/index.js';
import { addToCartSchema, updateCartItemSchema } from '../utils/validation.js';

export const getCart = async (request: FastifyRequest, reply: FastifyReply) => {
  try {
    let cart = await Cart.findOne({ userId: request.user.id }).populate('items.productId').lean();

    if (!cart) {
      cart = await Cart.create({ userId: request.user.id, items: [], totalPrice: 0 });
    }

    reply.send({
      success: true,
      data: { 
        cart,
        items: cart.items || []
      },
    });
  } catch (error) {
    throw error;
  }
};

export const addToCart = async (request: FastifyRequest, reply: FastifyReply) => {
  try {
    const validatedData = addToCartSchema.parse(request.body);

    // Check if product exists and is in stock
    const product = await Product.findById(validatedData.productId);
    if (!product) {
      return reply.status(404).send({
        success: false,
        message: 'Product not found',
      });
    }

    if (product.stock < validatedData.quantity) {
      return reply.status(400).send({
        success: false,
        message: 'Insufficient stock',
      });
    }

    // Find or create cart
    let cart = await Cart.findOne({ userId: request.user.id });
    if (!cart) {
      cart = new Cart({ userId: request.user.id, items: [], totalPrice: 0 });
    }

    // Check if product already in cart
    const existingItemIndex = cart.items.findIndex(
      item => item.productId.toString() === validatedData.productId
    );

    const price = product.discountPrice || product.price;

    if (existingItemIndex > -1) {
      // Update quantity
      cart.items[existingItemIndex].quantity += validatedData.quantity;
    } else {
      // Add new item
      cart.items.push({
        productId: validatedData.productId,
        quantity: validatedData.quantity,
        price,
      });
    }

    await cart.save();
    await cart.populate('items.productId');

    reply.send({
      success: true,
      message: 'Product added to cart',
      data: { cartItem: cart.items[cart.items.length - 1] },
    });
  } catch (error: any) {
    if (error.name === 'ZodError') {
      return reply.status(400).send({
        success: false,
        message: 'Validation error',
        errors: error.errors,
      });
    }
    throw error;
  }
};

export const updateCartItem = async (request: FastifyRequest, reply: FastifyReply) => {
  try {
    const validatedData = updateCartItemSchema.parse(request.body);

    const cart = await Cart.findOne({ userId: request.user.id });
    if (!cart) {
      return reply.status(404).send({
        success: false,
        message: 'Cart not found',
      });
    }

    const itemIndex = cart.items.findIndex(
      item => item.productId.toString() === validatedData.productId
    );

    if (itemIndex === -1) {
      return reply.status(404).send({
        success: false,
        message: 'Item not found in cart',
      });
    }

    // Check stock
    const product = await Product.findById(validatedData.productId);
    if (!product || product.stock < validatedData.quantity) {
      return reply.status(400).send({
        success: false,
        message: 'Insufficient stock',
      });
    }

    cart.items[itemIndex].quantity = validatedData.quantity;
    await cart.save();
    await cart.populate('items.productId');

    reply.send({
      success: true,
      message: 'Cart updated successfully',
      data: { cartItem: cart.items.find(i => i.productId.toString() === validatedData.productId) },
    });
  } catch (error: any) {
    if (error.name === 'ZodError') {
      return reply.status(400).send({
        success: false,
        message: 'Validation error',
        errors: error.errors,
      });
    }
    throw error;
  }
};

export const removeFromCart = async (
  request: FastifyRequest<{ Params: { productId: string } }>,
  reply: FastifyReply
) => {
  try {
    const cart = await Cart.findOne({ userId: request.user.id });
    if (!cart) {
      return reply.status(404).send({
        success: false,
        message: 'Cart not found',
      });
    }

    cart.items = cart.items.filter(
      item => item.productId.toString() !== request.params.productId
    );

    await cart.save();
    await cart.populate('items.productId');

    reply.send({
      success: true,
      message: 'Item removed from cart',
      data: { cart },
    });
  } catch (error) {
    throw error;
  }
};

export const clearCart = async (request: FastifyRequest, reply: FastifyReply) => {
  try {
    const cart = await Cart.findOne({ userId: request.user.id });
    if (!cart) {
      return reply.status(404).send({
        success: false,
        message: 'Cart not found',
      });
    }

    cart.items = [];
    cart.totalPrice = 0;
    await cart.save();

    reply.send({
      success: true,
      message: 'Cart cleared successfully',
      data: { cart },
    });
  } catch (error) {
    throw error;
  }
};
