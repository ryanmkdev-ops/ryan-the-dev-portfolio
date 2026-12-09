from django import forms

from .models import Message, Testimonial


class HoneypotMixin(forms.Form):
    website = forms.CharField(required=False, widget=forms.TextInput(attrs={"tabindex": "-1", "autocomplete": "off"}))

    def clean_website(self):
        if self.cleaned_data.get("website"):
            raise forms.ValidationError("spam")
        return ""


class MessageForm(HoneypotMixin, forms.ModelForm):
    class Meta:
        model = Message
        fields = ["name", "email", "phone", "subject", "body"]
        # the page's own markup renders these fields; names match the model

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.fields["body"].required = True


class CallForm(HoneypotMixin, forms.ModelForm):
    class Meta:
        model = Message
        fields = ["name", "email", "phone", "preferred_time", "subject"]

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        self.fields["phone"].required = True
        self.fields["preferred_time"].required = True


class TestimonialForm(forms.ModelForm):
    rating = forms.TypedChoiceField(choices=[(i, i) for i in range(5, 0, -1)], coerce=int, initial=5)

    class Meta:
        model = Testimonial
        fields = ["name", "role", "quote", "rating"]
