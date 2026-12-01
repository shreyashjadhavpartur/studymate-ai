import mongoose from 'mongoose';
import { ApiError } from './ApiError.js';

// Loads a document by id *and* owner. Every read/update/delete goes through
// this, so one user can never access another user's data by guessing ids.
export async function findOwned(Model, id, userId, label = 'Item') {
  if (!mongoose.isValidObjectId(id)) throw ApiError.notFound(`${label} not found`);
  const item = await Model.findOne({ _id: id, user: userId });
  if (!item) throw ApiError.notFound(`${label} not found`);
  return item;
}
