import { Router } from "express";
import { FavoritesController } from "../controllers/favoritesController.js";
import { BlocksRepository } from "../repositories/blocksRepository.js";
import { FavoritesRepository } from "../repositories/favoritesRepository.js";
import { ItineraryRepository } from "../repositories/itineraryRepository.js";
import { UserRepository } from "../repositories/userRepository.js";
import { FavoritesService } from "../services/favoritesService.js";

export const createFavoritesRouter = () => {
    const router = Router()

    const favoritesRepository = new FavoritesRepository()
    const userRepository = new UserRepository()
    const itineraryRepository = new ItineraryRepository()
    const favoritesService = new FavoritesService(favoritesRepository, userRepository, itineraryRepository, new BlocksRepository())
    const favoritesController = new FavoritesController(favoritesService)

    router.get('/user', favoritesController.getUserFavorites.bind(favoritesController));

    router.post('/:itineraryId', favoritesController.addFavorite.bind(favoritesController));
    router.delete('/:itineraryId', favoritesController.removeFavorite.bind(favoritesController));
    router.get('/:itineraryId', favoritesController.isFavorite.bind(favoritesController));


    return router;
}