# Brands, products and BOM templates

What you will learn: how to add a brand and a product, and how to build a BOM template (the ready-made list of parts for one type of box) and how its rows work.

## Steps

1. **Open the Masters screen.** Click **Products** in the top bar, then **Brands, Products & BOMs**. The page title says **All Masters**.
2. **Look at the tabs.** **Brands**, **Categories**, **Products**, **Units** and **BOM Templates**. Brands and products are the things you buy; categories group the products; units say how each product is counted; templates put parts together into a box.
3. **Press Add Brand.** The purple button at the top left always matches the tab you are on (here **Add Brand**). A small window opens.
4. **Type the brand name.** **Brand Name** is the only required box. **Category** (Primary, Import, Indian, Own, Generic or Other) and **Note** are optional.
5. **Press Save.** A green note says "Brand ... added" and the brand joins the list. The **Prices** column shows how many products have a price for it; a new brand shows 0. In the list you can edit a name or a note in place, and untick **Active** to hide a brand from the drop-down lists.
6. **Open the Products tab and press Add Product.** The list shows each product with its category, default specification, size, unit, whether it is active and how many brands have a price for it.
7. **Fill in the product.** Type the **Product Name**, choose the **Category** (here DC) and the **Unit**: **Nos** for pieces, **Mtr** for metres, and so on. **Specification** and **Size** are optional but help people find the right item.
8. **Press Save.** The product appears in the list with **Brands 0**. It has no price yet, so it cannot be priced in an estimate until you add one in the Price Matrix (see the next demo).
9. **Open the BOM Templates tab and click a template.** A row opens to show its parts: the component, the brand, the quantity, the rate and the amount. The last line, **Total (matrix cost)**, is the cost of one box. The buttons on the row are **Edit**, **Load** (use it in a new estimate) and **Clone** (copy it), and a red bin.
10. **Press New Template.** A larger window opens. Type the **Template Name** and choose the **Category** (the group the template belongs to). **Specs** and **Tags** are optional.
11. **Fill the first row.** Each row has a **Product**, a **Brand**, a **Qty** and a **Rate**. The brand list shows the price next to each name, for example "Havells ₹210", and lists brands without a price under "No price". The unit sits under the quantity.
12. **Read the Rate box.** The word **matrix** next to it means the rate comes from the Price Matrix and follows it when prices change. If you type a number in the box, that rate becomes **fixed** (the box turns coloured and a refresh button appears); the refresh button takes you back to the matrix price. Leave it empty for normal use.
13. **Press Add Row for the next part.** Choose the product, the brand and the quantity. The **Total** column and the **Total (matrix cost; fixed rates as typed)** line at the bottom add up as you go. Use the red bin on a row to remove it.
14. **Press Save Template.** A green note says "Created" with the template name, and the template appears in the list with its number of items and its estimated cost.

## Tips

- A small round **(i)** next to a heading or a box explains it: hover over it or press it. Esc closes the note. Pressing an (i) in a table heading never sorts the table.
- Add the price first, then build the template. A row with no price quotes at ₹0, and the app asks "Save anyway?" if you save such a template.
- A brand or product that is already used in a template or a saved estimate cannot be deleted. Untick **Active** instead; it disappears from the drop-down lists but old estimates keep it.
- Use **Clone** to make a similar template quickly, then change only what differs.
- Names must be unique: the app refuses a second brand, product or template with the same name.

## Who can do this

- **Admin and Manager:** can add and edit brands, products, units, categories and templates.
- **Admin only:** can delete them.
- **User:** cannot see this screen at all. The **Products** menu is not shown to a User, so a User never sees cost prices here and chooses a ready-made template from Quick Start or New Estimate instead.

## If something looks different

- **The Add button has another name.** It changes with the tab: Add Brand, Add Category, Add Unit, Add Product or New Template.
- **"A brand named ... already exists."** Pick another name, or search the list first: the brand may be there but inactive.
- **The new product shows 0 in the Brands column.** That is correct until you give it a price.
- **No Products menu.** Your role is User, or the menu is hidden on a small screen behind the three-line button.
