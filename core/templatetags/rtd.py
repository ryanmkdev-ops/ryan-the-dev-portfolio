from django import template

from core.strings import t as translate

register = template.Library()


@register.simple_tag(takes_context=True)
def t(context, key):
    return translate(key, context.get("lang", "en"))


@register.simple_tag(takes_context=True)
def tr(context, obj, field):
    return obj.tr(field, context.get("lang", "en"))
