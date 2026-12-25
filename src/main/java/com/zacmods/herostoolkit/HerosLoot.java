package com.zacmods.herostoolkit;

import java.util.Set;

import com.mojang.serialization.MapCodec;
import com.mojang.serialization.codecs.RecordCodecBuilder;

import it.unimi.dsi.fastutil.objects.ObjectArrayList;

import net.minecraft.core.registries.Registries;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.resources.ResourceKey;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.level.storage.loot.LootContext;
import net.minecraft.world.level.storage.loot.LootTable;
import net.minecraft.world.level.storage.loot.predicates.LootItemCondition;

import net.minecraftforge.common.loot.IGlobalLootModifier;
import net.minecraftforge.common.loot.LootModifier;
import net.minecraftforge.eventbus.api.bus.BusGroup;
import net.minecraftforge.registries.DeferredRegister;
import net.minecraftforge.registries.ForgeRegistries;
import net.minecraftforge.registries.RegistryObject;

/**
 * Adds a chance of a Hero's Toolkit enchanted book to vanilla structure chests.
 *
 * The book itself is data: data/heros_toolkit/loot_table/chests/toolkit_book.json (the odds: 1 book to 3 nothing,
 * so 25% per chest) picks a random enchantment from the tag data/heros_toolkit/tags/enchantment/chest_loot.json.
 *
 * On Forge this is a global loot modifier: data/forge/loot_modifiers/global_loot_modifiers.json switches on
 * data/heros_toolkit/loot_modifiers/toolkit_book.json, and that runs {@link AddToolkitBook}, which rolls the
 * book table once more whenever one of the chests listed below is filled.
 */
public final class HerosLoot {
	private static final ResourceKey<LootTable> TOOLKIT_BOOK = ResourceKey.create(Registries.LOOT_TABLE,
			HookshotMod.id("chests/toolkit_book"));

	private static final Set<ResourceLocation> CHESTS = Set.of(
			vanilla("chests/simple_dungeon"),
			vanilla("chests/abandoned_mineshaft"),
			vanilla("chests/desert_pyramid"),
			vanilla("chests/jungle_temple"),
			vanilla("chests/stronghold_library"),
			vanilla("chests/stronghold_corridor"),
			vanilla("chests/stronghold_crossing"),
			vanilla("chests/woodland_mansion"),
			vanilla("chests/ancient_city"),
			vanilla("chests/pillager_outpost"),
			vanilla("chests/underwater_ruin_big"),
			vanilla("chests/igloo_chest"));

	private static final DeferredRegister<MapCodec<? extends IGlobalLootModifier>> LOOT_MODIFIERS =
			DeferredRegister.create(ForgeRegistries.Keys.GLOBAL_LOOT_MODIFIER_SERIALIZERS, HookshotMod.MOD_ID);

	public static final RegistryObject<MapCodec<AddToolkitBook>> ADD_TOOLKIT_BOOK =
			LOOT_MODIFIERS.register("add_toolkit_book", () -> AddToolkitBook.CODEC);

	private HerosLoot() {
	}

	private static ResourceLocation vanilla(String path) {
		return ResourceLocation.fromNamespaceAndPath("minecraft", path);
	}

	public static void register(BusGroup modBus) {
		LOOT_MODIFIERS.register(modBus);
	}

	/** Rolls the Hero's Toolkit book table into the loot of the chests in {@link #CHESTS}. */
	public static final class AddToolkitBook extends LootModifier {
		static final MapCodec<AddToolkitBook> CODEC = RecordCodecBuilder.mapCodec(instance ->
				codecStart(instance).apply(instance, AddToolkitBook::new));

		private AddToolkitBook(LootItemCondition[] conditions) {
			super(conditions);
		}

		@SuppressWarnings("deprecation")
		@Override
		protected ObjectArrayList<ItemStack> doApply(LootTable table, ObjectArrayList<ItemStack> generatedLoot, LootContext context) {
			if (CHESTS.contains(context.getQueriedLootTableId())) {
				context.getResolver().lookupOrThrow(Registries.LOOT_TABLE).get(TOOLKIT_BOOK).ifPresent(book ->
						book.value().getRandomItemsRaw(context, LootTable.createStackSplitter(context.getLevel(), generatedLoot::add)));
			}
			return generatedLoot;
		}

		@Override
		public MapCodec<? extends IGlobalLootModifier> codec() {
			return ADD_TOOLKIT_BOOK.get();
		}
	}
}
