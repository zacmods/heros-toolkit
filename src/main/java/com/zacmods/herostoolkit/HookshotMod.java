package com.zacmods.herostoolkit;

import com.mojang.serialization.Codec;

import net.minecraft.core.component.DataComponentType;
import net.minecraft.core.registries.Registries;
import net.minecraft.network.codec.ByteBufCodecs;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.MobCategory;
import net.minecraft.world.item.CreativeModeTabs;
import net.minecraft.world.item.Item;

import net.neoforged.bus.api.IEventBus;
import net.neoforged.fml.ModContainer;
import net.neoforged.fml.common.Mod;
import net.neoforged.neoforge.event.BuildCreativeModeTabContentsEvent;
import net.neoforged.neoforge.registries.DeferredHolder;
import net.neoforged.neoforge.registries.DeferredItem;
import net.neoforged.neoforge.registries.DeferredRegister;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

@Mod(HookshotMod.MOD_ID)
public class HookshotMod {
	public static final String MOD_ID = "heros_toolkit";
	public static final Logger LOGGER = LoggerFactory.getLogger(MOD_ID);

	public static ResourceLocation id(String path) {
		return ResourceLocation.fromNamespaceAndPath(MOD_ID, path);
	}

	private static final DeferredRegister.DataComponents DATA_COMPONENTS =
			DeferredRegister.createDataComponents(Registries.DATA_COMPONENT_TYPE, MOD_ID);
	private static final DeferredRegister.Items ITEMS = DeferredRegister.createItems(MOD_ID);
	private static final DeferredRegister.Entities ENTITIES = DeferredRegister.createEntities(MOD_ID);

	/**
	 * Present on a hookshot stack when it is in "travel" mode (pull yourself to the hook).
	 * Absent = "fetch" mode (pull the target to you). The item model also switches on this.
	 */
	public static final DeferredHolder<DataComponentType<?>, DataComponentType<Boolean>> TRAVEL_MODE =
			DATA_COMPONENTS.<Boolean>registerComponentType("travel_mode",
					builder -> builder.persistent(Codec.BOOL).networkSynchronized(ByteBufCodecs.BOOL));

	// --- Items ---
	public static final DeferredItem<HookshotItem> HOOKSHOT = ITEMS.registerItem("hookshot",
			HookshotItem::new, properties -> properties.durability(1200).enchantable(14));

	public static final DeferredItem<BoomerangItem> BOOMERANG = ITEMS.registerItem("boomerang",
			BoomerangItem::new, properties -> properties.durability(300).enchantable(15));

	public static final DeferredItem<SlingshotItem> SLINGSHOT = ITEMS.registerItem("slingshot",
			SlingshotItem::new, properties -> properties.durability(384).enchantable(1));

	// Render-only items used to draw the flying hook head and its chain. Not added to any creative tab.
	public static final DeferredItem<Item> HOOK_HEAD = ITEMS.registerItem("hook_head", Item::new);
	public static final DeferredItem<Item> CHAIN_LINK = ITEMS.registerItem("chain_link", Item::new);

	// --- Entities ---
	public static final DeferredHolder<EntityType<?>, EntityType<HookshotEntity>> HOOK_ENTITY =
			ENTITIES.<HookshotEntity>registerEntityType("hook", HookshotEntity::new, MobCategory.MISC,
					builder -> builder.sized(0.25F, 0.25F).clientTrackingRange(4).updateInterval(1));

	public static final DeferredHolder<EntityType<?>, EntityType<BoomerangEntity>> BOOMERANG_ENTITY =
			ENTITIES.<BoomerangEntity>registerEntityType("boomerang", BoomerangEntity::new, MobCategory.MISC,
					builder -> builder.sized(0.5F, 0.25F).clientTrackingRange(4).updateInterval(1));

	public static final DeferredHolder<EntityType<?>, EntityType<SeedProjectile>> SEED_ENTITY =
			ENTITIES.<SeedProjectile>registerEntityType("seed", SeedProjectile::new, MobCategory.MISC,
					builder -> builder.sized(0.25F, 0.25F).clientTrackingRange(4).updateInterval(1));

	public HookshotMod(IEventBus modBus, ModContainer container) {
		DATA_COMPONENTS.register(modBus);
		ITEMS.register(modBus);
		ENTITIES.register(modBus);

		modBus.addListener(HookshotMod::addToCreativeTab);

		// A chance of a Hero's Toolkit enchanted book in dungeon, temple, stronghold and other structure chests.
		HerosLoot.register();

		LOGGER.info("Hero's Toolkit {} loaded. Hyah!", container.getModInfo().getVersion());
	}

	private static void addToCreativeTab(BuildCreativeModeTabContentsEvent event) {
		if (event.getTabKey() == CreativeModeTabs.TOOLS_AND_UTILITIES) {
			event.accept(HOOKSHOT);
			event.accept(BOOMERANG);
			event.accept(SLINGSHOT);
		}
	}
}
