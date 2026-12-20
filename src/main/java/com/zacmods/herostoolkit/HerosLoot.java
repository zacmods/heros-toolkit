package com.zacmods.herostoolkit;

import java.util.Set;

import net.minecraft.core.registries.Registries;
import net.minecraft.resources.Identifier;
import net.minecraft.resources.ResourceKey;
import net.minecraft.world.level.storage.loot.LootPool;
import net.minecraft.world.level.storage.loot.LootTable;
import net.minecraft.world.level.storage.loot.entries.NestedLootTable;

import net.neoforged.neoforge.common.NeoForge;
import net.neoforged.neoforge.event.LootTableLoadEvent;

/**
 * Adds a chance of a Hero's Toolkit enchanted book to vanilla structure chests.
 *
 * The book itself is data: data/heros_toolkit/loot_table/chests/toolkit_book.json (the odds: 1 book to 3 nothing,
 * so 25% per chest) picks a random enchantment from the tag data/heros_toolkit/tags/enchantment/chest_loot.json.
 * This class only adds one extra roll of that table to each chest listed below.
 */
public final class HerosLoot {
	private static final ResourceKey<LootTable> TOOLKIT_BOOK = ResourceKey.create(Registries.LOOT_TABLE,
			HookshotMod.id("chests/toolkit_book"));

	private static final Set<ResourceKey<LootTable>> CHESTS = Set.of(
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

	private static final String MOD_POOL = HookshotMod.MOD_ID + ":toolkit_book";

	private HerosLoot() {
	}

	private static ResourceKey<LootTable> vanilla(String path) {
		return ResourceKey.create(Registries.LOOT_TABLE, Identifier.fromNamespaceAndPath("minecraft", path));
	}

	public static void register() {
		NeoForge.EVENT_BUS.addListener(HerosLoot::onLootTableLoad);
	}

	private static void onLootTableLoad(LootTableLoadEvent event) {
		if (CHESTS.contains(event.getKey())) {
			event.getTable().addPool(LootPool.lootPool()
					.name(MOD_POOL)
					.add(NestedLootTable.lootTableReference(event.getRegistries().getOrThrow(TOOLKIT_BOOK)))
					.build());
		}
	}
}
