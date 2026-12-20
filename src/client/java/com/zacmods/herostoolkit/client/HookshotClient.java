package com.zacmods.herostoolkit.client;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;

import com.zacmods.herostoolkit.HookshotItem;
import com.zacmods.herostoolkit.HookshotMod;

import net.minecraft.ChatFormatting;
import net.minecraft.client.Minecraft;
import net.minecraft.client.Options;
import net.minecraft.network.chat.Component;
import net.minecraft.server.packs.PackType;
import net.minecraft.server.packs.repository.Pack;
import net.minecraft.server.packs.repository.PackSource;
import net.minecraft.world.item.ItemStack;

import net.neoforged.api.distmarker.Dist;
import net.neoforged.bus.api.IEventBus;
import net.neoforged.fml.common.Mod;
import net.neoforged.fml.loading.FMLPaths;
import net.neoforged.neoforge.client.registries.DependentDeferredRegister;
import net.neoforged.neoforge.common.NeoForge;
import net.neoforged.neoforge.event.AddPackFindersEvent;
import net.neoforged.neoforge.event.entity.player.ItemTooltipEvent;

@Mod(value = HookshotMod.MOD_ID, dist = Dist.CLIENT)
public class HookshotClient {
	/** Where the built-in Rupees pack lives inside the jar (src/main/resources/resourcepacks/rupees). */
	private static final String RUPEES_PACK_PATH = "resourcepacks/rupees";
	/** The id NeoForge gives a pack registered with AddPackFindersEvent#addPackFinders. */
	private static final String RUPEES_PACK_ID = "mod/" + HookshotMod.MOD_ID + ":" + RUPEES_PACK_PATH;

	private static final DependentDeferredRegister.EntityRenderers ENTITY_RENDERERS =
			DependentDeferredRegister.createEntityRenderers(HookshotMod.MOD_ID);

	public HookshotClient(IEventBus modBus) {
		ENTITY_RENDERERS.registerRenderer(HookshotMod.HOOK_ENTITY, HookshotRenderer::new);
		ENTITY_RENDERERS.registerRenderer(HookshotMod.BOOMERANG_ENTITY, BoomerangRenderer::new);
		ENTITY_RENDERERS.registerRenderer(HookshotMod.SEED_ENTITY, SeedRenderer::new);
		ENTITY_RENDERERS.register(modBus);

		modBus.addListener(HookshotClient::addRupeesPack);

		// Short "how to use it" lines under each item's name. The text lives in lang/en_us.json.
		NeoForge.EVENT_BUS.addListener(HookshotClient::onTooltip);
	}

	/**
	 * Built-in resource pack that turns emeralds into rupees (texture + name).
	 * On by default; players can switch it off under Options > Resource Packs.
	 */
	private static void addRupeesPack(AddPackFindersEvent event) {
		if (event.getPackType() != PackType.CLIENT_RESOURCES) {
			return;
		}
		event.addPackFinders(HookshotMod.id(RUPEES_PACK_PATH), PackType.CLIENT_RESOURCES,
				Component.literal("Hero's Toolkit: Rupees"), PackSource.BUILT_IN, false, Pack.Position.TOP);
		enableRupeesOnFirstLaunch();
	}

	/**
	 * NeoForge leaves optional mod resource packs switched off. To match the Fabric version (on by default, but
	 * the player can turn it off), the pack is selected once, the first time the mod runs, and a marker file
	 * in the config folder remembers that so a player's later choice to turn it off sticks.
	 */
	private static void enableRupeesOnFirstLaunch() {
		Path marker = FMLPaths.CONFIGDIR.get().resolve(HookshotMod.MOD_ID + "-rupees-enabled-once.txt");
		if (Files.exists(marker)) {
			return;
		}
		Options options = Minecraft.getInstance().options;
		if (options != null && !options.resourcePacks.contains(RUPEES_PACK_ID)) {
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
		if (stack.is(HookshotMod.HOOKSHOT)) {
			boolean travel = HookshotItem.isTravelMode(stack);
			lines.add(gray("tooltip.heros_toolkit.hookshot.fire"));
			lines.add(gray("tooltip.heros_toolkit.hookshot.switch"));
			lines.add(Component.translatable("tooltip.heros_toolkit.hookshot.mode",
					Component.translatable(travel ? "tooltip.heros_toolkit.mode.travel" : "tooltip.heros_toolkit.mode.fetch")
							.withStyle(travel ? ChatFormatting.AQUA : ChatFormatting.RED))
					.withStyle(ChatFormatting.GRAY));
		} else if (stack.is(HookshotMod.BOOMERANG)) {
			lines.add(gray("tooltip.heros_toolkit.boomerang.use"));
			lines.add(gray("tooltip.heros_toolkit.boomerang.info"));
		} else if (stack.is(HookshotMod.SLINGSHOT)) {
			lines.add(gray("tooltip.heros_toolkit.slingshot.use"));
			lines.add(gray("tooltip.heros_toolkit.slingshot.ammo"));
		}
	}

	private static Component gray(String key) {
		return Component.translatable(key).withStyle(ChatFormatting.GRAY);
	}
}
