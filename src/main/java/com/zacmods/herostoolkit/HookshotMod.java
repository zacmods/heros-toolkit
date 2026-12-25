package com.zacmods.herostoolkit;

import com.mojang.serialization.Codec;
import com.zacmods.herostoolkit.client.HookshotClient;

import net.minecraft.core.component.DataComponentType;
import net.minecraft.core.registries.Registries;
import net.minecraft.network.codec.ByteBufCodecs;
import net.minecraft.resources.ResourceLocation;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.MobCategory;
import net.minecraft.world.item.CreativeModeTabs;
import net.minecraft.world.item.Item;

import net.minecraftforge.api.distmarker.Dist;
import net.minecraftforge.event.BuildCreativeModeTabContentsEvent;
import net.minecraftforge.eventbus.api.bus.BusGroup;
import net.minecraftforge.fml.common.Mod;
import net.minecraftforge.fml.javafmlmod.FMLJavaModLoadingContext;
import net.minecraftforge.fml.loading.FMLEnvironment;
import net.minecraftforge.registries.DeferredRegister;
import net.minecraftforge.registries.ForgeRegistries;
import net.minecraftforge.registries.RegistryObject;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

@Mod(HookshotMod.MOD_ID)
public final class HookshotMod {
	public static final String MOD_ID = "heros_toolkit";
	public static final Logger LOGGER = LoggerFactory.getLogger(MOD_ID);

	public static ResourceLocation id(String path) {
		return ResourceLocation.fromNamespaceAndPath(MOD_ID, path);
	}

	private static final DeferredRegister<DataComponentType<?>> DATA_COMPONENTS =
			DeferredRegister.create(Registries.DATA_COMPONENT_TYPE, MOD_ID);
	private static final DeferredRegister<Item> ITEMS = DeferredRegister.create(ForgeRegistries.ITEMS, MOD_ID);
	private static final DeferredRegister<EntityType<?>> ENTITIES = DeferredRegister.create(ForgeRegistries.ENTITY_TYPES, MOD_ID);

	/**
	 * Present on a hookshot stack when it is in "travel" mode (pull yourself to the hook).
	 * Absent = "fetch" mode (pull the target to you). The item model also switches on this.
	 */
	public static final RegistryObject<DataComponentType<Boolean>> TRAVEL_MODE = DATA_COMPONENTS.register("travel_mode",
			() -> DataComponentType.<Boolean>builder().persistent(Codec.BOOL).networkSynchronized(ByteBufCodecs.BOOL).build());

	// --- Items ---
	public static final RegistryObject<HookshotItem> HOOKSHOT = ITEMS.register("hookshot",
			() -> new HookshotItem(new Item.Properties().setId(ITEMS.key("hookshot")).durability(1200).enchantable(14)));

	public static final RegistryObject<BoomerangItem> BOOMERANG = ITEMS.register("boomerang",
			() -> new BoomerangItem(new Item.Properties().setId(ITEMS.key("boomerang")).durability(300).enchantable(15)));

	public static final RegistryObject<SlingshotItem> SLINGSHOT = ITEMS.register("slingshot",
			() -> new SlingshotItem(new Item.Properties().setId(ITEMS.key("slingshot")).durability(384).enchantable(1)));

	// Render-only items used to draw the flying hook head and its chain. Not added to any creative tab.
	public static final RegistryObject<Item> HOOK_HEAD = ITEMS.register("hook_head",
			() -> new Item(new Item.Properties().setId(ITEMS.key("hook_head"))));

	public static final RegistryObject<Item> CHAIN_LINK = ITEMS.register("chain_link",
			() -> new Item(new Item.Properties().setId(ITEMS.key("chain_link"))));

	// --- Entities ---
	public static final RegistryObject<EntityType<HookshotEntity>> HOOK_ENTITY = ENTITIES.register("hook",
			() -> EntityType.Builder.<HookshotEntity>of(HookshotEntity::new, MobCategory.MISC)
					.sized(0.25F, 0.25F)
					.clientTrackingRange(4)
					.updateInterval(1)
					.build(ENTITIES.key("hook")));

	public static final RegistryObject<EntityType<BoomerangEntity>> BOOMERANG_ENTITY = ENTITIES.register("boomerang",
			() -> EntityType.Builder.<BoomerangEntity>of(BoomerangEntity::new, MobCategory.MISC)
					.sized(0.5F, 0.25F)
					.clientTrackingRange(4)
					.updateInterval(1)
					.build(ENTITIES.key("boomerang")));

	public static final RegistryObject<EntityType<SeedProjectile>> SEED_ENTITY = ENTITIES.register("seed",
			() -> EntityType.Builder.<SeedProjectile>of(SeedProjectile::new, MobCategory.MISC)
					.sized(0.25F, 0.25F)
					.clientTrackingRange(4)
					.updateInterval(1)
					.build(ENTITIES.key("seed")));

	public HookshotMod(FMLJavaModLoadingContext context) {
		BusGroup modBus = context.getModBusGroup();
		DATA_COMPONENTS.register(modBus);
		ITEMS.register(modBus);
		ENTITIES.register(modBus);

		BuildCreativeModeTabContentsEvent.BUS.addListener(HookshotMod::addToCreativeTab);

		// A chance of a Hero's Toolkit enchanted book in dungeon, temple, stronghold and other structure chests.
		HerosLoot.register(modBus);

		// Renderers, tooltips and the Rupees pack. HookshotClient is only loaded on a client, never on a dedicated server.
		if (FMLEnvironment.dist == Dist.CLIENT) {
			HookshotClient.init(modBus);
		}

		LOGGER.info("Hero's Toolkit {} loaded. Hyah!", context.getContainer().getModInfo().getVersion());
	}

	private static void addToCreativeTab(BuildCreativeModeTabContentsEvent event) {
		if (event.getTabKey() == CreativeModeTabs.TOOLS_AND_UTILITIES) {
			event.accept(HOOKSHOT);
			event.accept(BOOMERANG);
			event.accept(SLINGSHOT);
		}
	}
}
