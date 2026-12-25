package com.zacmods.herostoolkit.client;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;
import java.util.Optional;

import com.zacmods.herostoolkit.HookshotItem;
import com.zacmods.herostoolkit.HookshotMod;

import net.minecraft.ChatFormatting;
import net.minecraft.client.Minecraft;
import net.minecraft.client.Options;
import net.minecraft.network.chat.Component;
import net.minecraft.server.packs.PackLocationInfo;
import net.minecraft.server.packs.PackSelectionConfig;
import net.minecraft.server.packs.PackType;
import net.minecraft.server.packs.PathPackResources;
import net.minecraft.server.packs.repository.Pack;
import net.minecraft.server.packs.repository.PackSource;
import net.minecraft.world.item.ItemStack;

import net.minecraftforge.client.event.EntityRenderersEvent;
import net.minecraftforge.event.AddPackFindersEvent;
import net.minecraftforge.event.entity.player.ItemTooltipEvent;
import net.minecraftforge.eventbus.api.bus.BusGroup;
import net.minecraftforge.fml.ModList;
import net.minecraftforge.fml.loading.FMLPaths;

/** Client-only setup. Called from {@link HookshotMod}'s constructor, and only when running on a client. */
public final class HookshotClient {
	/** The id of the built-in Rupees pack, as it's saved in options.txt. */
	private static final String RUPEES_PACK_ID = HookshotMod.MOD_ID + ":rupees";

	private HookshotClient() {
	}

	public static void init(BusGroup modBus) {
		EntityRenderersEvent.RegisterRenderers.BUS.addListener(HookshotClient::registerRenderers);
		AddPackFindersEvent.BUS.addListener(HookshotClient::addRupeesPack);

		// Short "how to use it" lines under each item's name. The text lives in lang/en_us.json.
		ItemTooltipEvent.BUS.addListener(HookshotClient::onTooltip);
	}

	private static void registerRenderers(EntityRenderersEvent.RegisterRenderers event) {
		event.registerEntityRenderer(HookshotMod.HOOK_ENTITY.get(), HookshotRenderer::new);
		event.registerEntityRenderer(HookshotMod.BOOMERANG_ENTITY.get(), BoomerangRenderer::new);
		event.registerEntityRenderer(HookshotMod.SEED_ENTITY.get(), SeedRenderer::new);
	}

	/**
	 * Built-in resource pack that turns emeralds into rupees (texture + name).
	 * On by default; players can switch it off under Options > Resource Packs.
	 */
	private static void addRupeesPack(AddPackFindersEvent event) {
		if (event.getPackType() != PackType.CLIENT_RESOURCES) {
			return;
		}
		Path root = ModList.get().getModFileById(HookshotMod.MOD_ID).getFile().findResource("resourcepacks/rupees");
		PackLocationInfo info = new PackLocationInfo(RUPEES_PACK_ID, Component.literal("Hero's Toolkit: Rupees"),
				PackSource.BUILT_IN, Optional.empty());
		Pack pack = Pack.readMetaAndCreate(info, new PathPackResources.PathResourcesSupplier(root), PackType.CLIENT_RESOURCES,
				new PackSelectionConfig(false, Pack.Position.TOP, false));
		if (pack == null) {
			HookshotMod.LOGGER.warn("Couldn't load the built-in Rupees resource pack from {}", root);
			return;
		}
		event.addRepositorySource(packs -> packs.accept(pack));
		enableRupeesOnFirstLaunch();
	}

	/**
	 * Forge leaves extra mod resource packs switched off. To match the Fabric version (on by default, but
	 * the player can turn it off), the pack is selected once, the first time the mod runs, and a marker file
	 * in the config folder remembers that so a player's later choice to turn it off sticks.
	 */
	private static void enableRupeesOnFirstLaunch() {
		Path marker = FMLPaths.CONFIGDIR.get().resolve(HookshotMod.MOD_ID + "-rupees-enabled-once.txt");
		if (Files.exists(marker)) {
			return;
		}
		Options options = Minecraft.getInstance().options;
		if (options == null) {
			return; // Too early to change the selection; try again next launch.
		}
		if (!options.resourcePacks.contains(RUPEES_PACK_ID)) {
			options.resourcePacks.add(RUPEES_PACK_ID);
		}
		try {
			Files.writeString(marker, "The Hero's Toolkit Rupees pack has been switched on once. Delete this file to switch it on again at the next launch.\n");
		} catch (IOException e) {
			HookshotMod.LOGGER.warn("Couldn't write {}", marker, e);
		}
	}

	private static void onTooltip(ItemTooltipEvent event) {
		addHowToUse(event.getItemStack(), event.getToolTip());
	}

	private static void addHowToUse(ItemStack stack, List<Component> lines) {
		if (stack.is(HookshotMod.HOOKSHOT.get())) {
			boolean travel = HookshotItem.isTravelMode(stack);
			lines.add(gray("tooltip.heros_toolkit.hookshot.fire"));
			lines.add(gray("tooltip.heros_toolkit.hookshot.switch"));
			lines.add(Component.translatable("tooltip.heros_toolkit.hookshot.mode",
					Component.translatable(travel ? "tooltip.heros_toolkit.mode.travel" : "tooltip.heros_toolkit.mode.fetch")
							.withStyle(travel ? ChatFormatting.AQUA : ChatFormatting.RED))
					.withStyle(ChatFormatting.GRAY));
		} else if (stack.is(HookshotMod.BOOMERANG.get())) {
			lines.add(gray("tooltip.heros_toolkit.boomerang.use"));
			lines.add(gray("tooltip.heros_toolkit.boomerang.info"));
		} else if (stack.is(HookshotMod.SLINGSHOT.get())) {
			lines.add(gray("tooltip.heros_toolkit.slingshot.use"));
			lines.add(gray("tooltip.heros_toolkit.slingshot.ammo"));
		}
	}

	private static Component gray(String key) {
		return Component.translatable(key).withStyle(ChatFormatting.GRAY);
	}
}
