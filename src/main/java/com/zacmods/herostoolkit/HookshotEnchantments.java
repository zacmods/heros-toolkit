package com.zacmods.herostoolkit;

import net.minecraft.core.registries.Registries;
import net.minecraft.resources.ResourceKey;
import net.minecraft.world.InteractionHand;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.ai.attributes.Attributes;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.enchantment.Enchantments;
import net.minecraft.world.item.enchantment.Enchantment;
import net.minecraft.world.item.enchantment.EnchantmentHelper;
import net.minecraft.world.level.Level;
import net.minecraft.world.phys.Vec3;

/**
 * The mod's enchantments. Their definitions (max level, rarity, which items accept them, enchanting-table
 * and loot/trade availability) live in data/heros_toolkit/enchantment/*.json and the enchantment tags.
 * This class just names them and reads their level off an item.
 */
public final class HookshotEnchantments {
	// Hookshot
	public static final ResourceKey<Enchantment> REACH = key("reach");
	public static final ResourceKey<Enchantment> QUICK_DRAW = key("quick_draw");
	public static final ResourceKey<Enchantment> STRONG_GRIP = key("strong_grip");
	// Boomerang
	public static final ResourceKey<Enchantment> RICOCHET = key("ricochet");
	public static final ResourceKey<Enchantment> LONG_THROW = key("long_throw");
	public static final ResourceKey<Enchantment> STUNNING = key("stunning");
	// Slingshot
	public static final ResourceKey<Enchantment> SOWING = key("sowing");
	public static final ResourceKey<Enchantment> SNAP = key("snap");
	// Boots. Pegasus is pure data (a sprint-only movement speed boost in pegasus.json); no code reads it.
	public static final ResourceKey<Enchantment> PEGASUS = key("pegasus");

	private HookshotEnchantments() {
	}

	private static ResourceKey<Enchantment> key(String path) {
		return ResourceKey.create(Registries.ENCHANTMENT, HookshotMod.id(path));
	}

	/**
	 * Runs a ranged hit with the weapon briefly in the player's main hand, then puts back whatever they held.
	 * Vanilla reads Looting from the killer's main hand at the moment a mob dies, and a thrown boomerang
	 * (or a slingshot you've since swapped away from) isn't there. Only done when the weapon has Looting.
	 */
	public static void hitWithWeapon(Player player, ItemStack weapon, Runnable hit) {
		ItemStack held = player.getMainHandItem();
		if (weapon.isEmpty() || held == weapon || level(player.level(), weapon, Enchantments.LOOTING) == 0) {
			hit.run();
			return;
		}
		player.setItemInHand(InteractionHand.MAIN_HAND, weapon);
		try {
			hit.run();
		} finally {
			player.setItemInHand(InteractionHand.MAIN_HAND, held);
		}
	}

	/** Level of the given enchantment on the stack, or 0. Safe if a data pack removed the enchantment. */
	public static int level(Level level, ItemStack stack, ResourceKey<Enchantment> enchantment) {
		if (stack.isEmpty()) {
			return 0;
		}
		return level.registryAccess().lookupOrThrow(Registries.ENCHANTMENT).get(enchantment)
				.map(holder -> EnchantmentHelper.getItemEnchantmentLevel(holder, stack))
				.orElse(0);
	}

	/**
	 * Knockback: shoves the target along the projectile's flight path, like a Punch arrow.
	 * Done by hand because LivingEntity.knockback() changed its arguments in 26.x.
	 * Knockback Resistance (netherite armor, iron golems, etc.) still counts.
	 */
	public static void shove(LivingEntity target, double strength, Vec3 direction) {
		strength *= 1.0 - target.getAttributeValue(Attributes.KNOCKBACK_RESISTANCE);
		Vec3 flat = new Vec3(direction.x, 0.0, direction.z);
		if (strength <= 0.0 || flat.lengthSqr() < 1.0E-6) {
			return;
		}
		flat = flat.normalize().scale(strength);
		Vec3 v = target.getDeltaMovement();
		double up = target.onGround() ? Math.min(0.4, v.y / 2.0 + strength) : v.y;
		target.setDeltaMovement(v.x / 2.0 + flat.x, up, v.z / 2.0 + flat.z);
	}
}
