package com.zacmods.herostoolkit;

import net.minecraft.core.registries.Registries;
import net.minecraft.tags.TagKey;
import net.minecraft.world.InteractionHand;
import net.minecraft.world.InteractionResult;
import net.minecraft.world.entity.LivingEntity;
import net.minecraft.world.entity.player.Inventory;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.item.Item;
import net.minecraft.world.item.ItemStack;
import net.minecraft.world.item.ItemUseAnimation;
import net.minecraft.world.item.enchantment.Enchantments;
import net.minecraft.world.item.Items;
import net.minecraft.world.level.Level;
import net.minecraft.world.phys.Vec3;

/**
 * Hold right-click to pull back, release to fire a seed. Any item in the heros_toolkit:slingshot_ammo tag
 * (all vanilla seeds) works as ammo; one seed per shot.
 */
public class SlingshotItem extends Item {
	/** What the slingshot can fire. Editable with a data pack. */
	public static final TagKey<Item> AMMO = TagKey.create(Registries.ITEM, HookshotMod.id("slingshot_ammo"));

	// ---- Tuning ----
	public static final float BASE_DAMAGE = 1.0F;      // half a heart at the lightest pull
	public static final float DRAW_DAMAGE = 2.0F;      // + up to 1 heart at full pull (so 0.5 to 1.5 hearts)
	public static final float HEAVY_SEED_BONUS = 1.0F; // melon, pumpkin and pitcher pods hit harder
	public static final double MIN_SPEED = 0.8;        // blocks per tick
	public static final double DRAW_SPEED = 1.4;       // + up to this at full pull
	public static final int FULL_DRAW_TICKS = 16;      // a little quicker than a bow (20); Quick Charge takes 4 off per level
	public static final float MULTISHOT_ANGLE = 10.0F; // degrees between Multishot's seeds, same as the crossbow

	public SlingshotItem(Properties properties) {
		super(properties);
	}

	@Override
	public int getUseDuration(ItemStack stack, LivingEntity entity) {
		return 72000; // "as long as you hold it", same as the bow
	}

	@Override
	public ItemUseAnimation getUseAnimation(ItemStack stack) {
		return ItemUseAnimation.BOW;
	}

	@Override
	public InteractionResult use(Level level, Player player, InteractionHand hand) {
		if (!player.hasInfiniteMaterials() && findAmmo(player).isEmpty()) {
			return InteractionResult.FAIL;
		}
		player.startUsingItem(hand);
		return InteractionResult.CONSUME;
	}

	@Override
	public boolean releaseUsing(ItemStack slingshot, Level level, LivingEntity entity, int timeLeft) {
		if (!(entity instanceof Player player)) {
			return false;
		}
		int quickCharge = HookshotEnchantments.level(level, slingshot, Enchantments.QUICK_CHARGE);
		float power = powerForTime(getUseDuration(slingshot, entity) - timeLeft, drawTicks(quickCharge));
		if (power < 0.1F) {
			return false;
		}

		ItemStack ammo = findAmmo(player);
		boolean infinite = player.hasInfiniteMaterials();
		if (ammo.isEmpty() && !infinite) {
			return false;
		}
		Item seed = ammo.isEmpty() ? Items.WHEAT_SEEDS : ammo.getItem();

		if (!level.isClientSide()) {
			int snap = HookshotEnchantments.level(level, slingshot, HookshotEnchantments.SNAP);
			int multishot = HookshotEnchantments.level(level, slingshot, Enchantments.MULTISHOT);
			int piercing = HookshotEnchantments.level(level, slingshot, Enchantments.PIERCING);
			int sowing = HookshotEnchantments.level(level, slingshot, HookshotEnchantments.SOWING);
			int knockback = HookshotEnchantments.level(level, slingshot, Enchantments.KNOCKBACK);
			ItemStack weapon = slingshot.copy(); // so Looting counts even if you switch items mid-flight

			float damage = BASE_DAMAGE + DRAW_DAMAGE * power + snap + (isHeavySeed(seed) ? HEAVY_SEED_BONUS : 0.0F);
			double speed = MIN_SPEED + DRAW_SPEED * power;

			if (multishot > 0) {
				// Three seeds in a fan for the price of one. Only the middle one can plant or drop back,
				// so Multishot can't be used to multiply seeds.
				for (int i = -1; i <= 1; i++) {
					SeedProjectile.shoot(level, player, seed, damage, speed, i * MULTISHOT_ANGLE, i == 0, sowing, piercing, knockback, weapon);
				}
			} else {
				SeedProjectile.shoot(level, player, seed, damage, speed, 0.0F, true, sowing, piercing, knockback, weapon);
			}

			if (!infinite) {
				ammo.shrink(1);
				slingshot.hurtAndBreak(1, player, player.getUsedItemHand());
			}
		}

		player.playSound(HookshotEntity.sound("entity.arrow.shoot"), 0.7F, 1.6F + power * 0.3F);
		return true;
	}

	/** Ticks to reach full power: 16, or 12 / 8 / 4 with Quick Charge I / II / III. */
	public static int drawTicks(int quickCharge) {
		return Math.max(4, FULL_DRAW_TICKS - 4 * quickCharge);
	}

	/** Same curve as the bow, just a little quicker to reach full power. */
	public static float powerForTime(int ticksHeld, int drawTicks) {
		float f = ticksHeld / (float) drawTicks;
		f = (f * f + f * 2.0F) / 3.0F;
		return Math.min(f, 1.0F);
	}

	public static boolean isHeavySeed(Item seed) {
		return seed == Items.MELON_SEEDS || seed == Items.PUMPKIN_SEEDS || seed == Items.PITCHER_POD;
	}

	/** First seed in the off hand, then the rest of the inventory. */
	public static ItemStack findAmmo(Player player) {
		if (player.getOffhandItem().is(AMMO)) {
			return player.getOffhandItem();
		}
		Inventory inventory = player.getInventory();
		for (int i = 0; i < inventory.getContainerSize(); i++) {
			ItemStack stack = inventory.getItem(i);
			if (stack.is(AMMO)) {
				return stack;
			}
		}
		return ItemStack.EMPTY;
	}

	/** Takes one of this exact seed from the player (used by Sowing for each extra crop it plants). */
	public static boolean consumeSeed(Player player, Item seed) {
		if (player.hasInfiniteMaterials()) {
			return true;
		}
		if (player.getOffhandItem().is(seed)) {
			player.getOffhandItem().shrink(1);
			return true;
		}
		Inventory inventory = player.getInventory();
		for (int i = 0; i < inventory.getContainerSize(); i++) {
			ItemStack stack = inventory.getItem(i);
			if (stack.is(seed)) {
				stack.shrink(1);
				return true;
			}
		}
		return false;
	}

	/** Direction for a shot, turned sideways by yawOffset degrees (for Multishot). */
	static Vec3 aim(Player player, float yawOffset) {
		Vec3 look = player.getLookAngle();
		return yawOffset == 0.0F ? look : look.yRot((float) Math.toRadians(yawOffset));
	}
}
